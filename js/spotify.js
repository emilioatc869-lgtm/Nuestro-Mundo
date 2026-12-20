/* Spotify para navegador: OAuth Authorization Code + PKCE y Web Playback SDK oficial.
   Client ID público y preferencias ligeras en localStorage; tokens solo en sessionStorage. */
(function () {
  "use strict";

  var CLIENT_KEY = "entre-nosotros-spotify-client-id-v1";
  var TOKEN_KEY = "entre-nosotros-spotify-session-v1";
  var OAUTH_STATE_KEY = "entre-nosotros-spotify-oauth-state-v1";
  var VERIFIER_KEY = "entre-nosotros-spotify-pkce-verifier-v1";
  var REDIRECTS_KEY = "entre-nosotros-spotify-redirect-uris-v1";
  var REDIRECT_SESSION_KEY = "entre-nosotros-spotify-redirect-session-v1";
  var REDIRECT_LOCAL_FALLBACK = "http://127.0.0.1:4173/";
  var SCOPES = ["streaming", "user-read-playback-state", "user-modify-playback-state", "user-read-currently-playing", "playlist-read-private", "playlist-read-collaborative", "user-read-private"];
  var dialogo = document.getElementById("spotify-dialog");
  var estado = document.getElementById("spotify-estado");
  var clientInput = document.getElementById("spotify-client-id");
  var redirectLocalInput = document.getElementById("spotify-redirect-local");
  var redirectProductionInput = document.getElementById("spotify-redirect-production");
  var linkButton = document.getElementById("spotify-vincular");
  var unlinkButton = document.getElementById("spotify-desvincular");
  var biblioteca = document.getElementById("spotify-biblioteca");
  var player = null;
  var deviceId = null;
  var playbackState = null;
  var progressTimer = null;
  var progressPosition = 0;
  var progressStartedAt = 0;
  var volume = 0.45;
  var clientId = "";
  var session = null;
  var sdkLoading = false;

  if (!dialogo || !estado || !clientInput || !redirectLocalInput || !redirectProductionInput || !linkButton || !unlinkButton || !biblioteca) return;

  function storage(kind, key, value) {
    try {
      var box = window[kind];
      if (value === undefined) return box.getItem(key);
      if (value === null) box.removeItem(key);
      else box.setItem(key, value);
    } catch (e) { return null; }
    return value;
  }

  function setStatus(text, error) {
    estado.textContent = text;
    estado.dataset.error = error ? "1" : "0";
  }

  function esHostLocal(hostname) {
    return hostname === "localhost" || esLoopbackIp(hostname);
  }

  function esLoopbackIp(hostname) {
    return hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
  }

  function esEntornoLocal() {
    return window.location.protocol === "file:" || esHostLocal(window.location.hostname);
  }

  function uriActual() {
    if (window.location.protocol === "file:") return "";
    return window.location.origin + window.location.pathname;
  }

  function leerRedirects() {
    try {
      var saved = storage("localStorage", REDIRECTS_KEY);
      var parsed = saved ? JSON.parse(saved) : {};
      return { local: parsed.local || "", production: parsed.production || "" };
    } catch (e) { return { local: "", production: "" }; }
  }

  function redirectUri() {
    if (esEntornoLocal()) return redirectLocalInput.value.trim() || (window.location.protocol === "file:" ? REDIRECT_LOCAL_FALLBACK : uriActual());
    return redirectProductionInput.value.trim() || (window.location.protocol === "https:" ? uriActual() : "");
  }

  function normalizarRuta(pathname) {
    if (!pathname) return "/";
    var clean = pathname.replace(/\/index\.html$/i, "").replace(/\/+$/, "");
    return clean || "/";
  }

  function validarRedirect(uri, local) {
    if (!uri) return false;
    try {
      var parsed = new URL(uri);
      if (parsed.search || parsed.hash || parsed.username || parsed.password) return false;
      var locPath = normalizarRuta(window.location.pathname);
      var uriPath = normalizarRuta(parsed.pathname);
      if (local) {
        var locPort = window.location.port || (window.location.protocol === "http:" ? "80" : "443");
        var uriPort = parsed.port || (parsed.protocol === "http:" ? "80" : "443");
        return parsed.protocol === "http:" &&
               esLoopbackIp(parsed.hostname) &&
               uriPort === locPort &&
               uriPath === locPath;
      }
      return parsed.protocol === "https:" &&
             !esLoopbackIp(parsed.hostname) &&
             parsed.origin === window.location.origin &&
             uriPath === locPath;
    } catch (e) { return false; }
  }

  function guardarRedirects() {
    var config = { local: redirectLocalInput.value.trim(), production: redirectProductionInput.value.trim() };
    storage("localStorage", REDIRECTS_KEY, JSON.stringify(config));
    return config;
  }

  function limpiarOAuthTemporal() {
    storage("sessionStorage", OAUTH_STATE_KEY, null);
    storage("sessionStorage", VERIFIER_KEY, null);
    storage("sessionStorage", REDIRECT_SESSION_KEY, null);
  }

  function showDialog() {
    if (typeof dialogo.showModal === "function") {
      if (!dialogo.open) dialogo.showModal();
    } else {
      dialogo.setAttribute("open", "");
      dialogo.setAttribute("role", "dialog");
      dialogo.setAttribute("aria-modal", "true");
    }
  }

  function closeDialog() {
    if (typeof dialogo.close === "function" && dialogo.open) dialogo.close();
    else dialogo.removeAttribute("open");
  }

  function cleanCallbackUrl() {
    try {
      var clean = window.location.pathname + window.location.hash;
      window.history.replaceState(null, "", clean);
    } catch (e) { /* history puede estar limitada al abrir el documento local */ }
  }

  function randomVerifier() {
    var bytes = new Uint8Array(64);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, function (n) { return n.toString(16).padStart(2, "0"); }).join("");
  }

  function base64Url(bytes) {
    var binary = "";
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function sha256(value) {
    return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)).then(function (buffer) {
      return base64Url(new Uint8Array(buffer));
    });
  }

  function readSession() {
    try {
      var saved = storage("sessionStorage", TOKEN_KEY);
      if (!saved) return null;
      var parsed = JSON.parse(saved);
      return parsed && parsed.access_token && parsed.expires_at > Date.now() ? parsed : null;
    } catch (e) { return null; }
  }

  function saveSession(value) {
    session = value;
    storage("sessionStorage", TOKEN_KEY, JSON.stringify(value));
    paintConnection();
  }

  function paintConnection() {
    var connected = !!(session && session.access_token && session.expires_at > Date.now());
    biblioteca.hidden = !connected;
    unlinkButton.hidden = !connected;
    linkButton.textContent = connected ? "Cuenta vinculada" : "Vincular Spotify";
    linkButton.disabled = connected;
    if (!clientId) linkButton.disabled = true;
    if (!connected) {
      setStatus(clientId ? "Spotify no está vinculado." : "Añade el Client ID público de tu app de Spotify.", false);
    }
  }

  function callbackError() {
    var params = new URLSearchParams(window.location.search);
    var error = params.get("error");
    var code = params.get("code");
    if (!error && !code) return false;
    showDialog();
    if (error) {
      limpiarOAuthTemporal();
      setStatus("Spotify no completó la autorización: " + error + ". Puedes volver a intentarlo.", true);
      cleanCallbackUrl();
      return true;
    }
    var receivedState = params.get("state");
    var expectedState = storage("sessionStorage", OAUTH_STATE_KEY);
    var verifier = storage("sessionStorage", VERIFIER_KEY);
    var expectedRedirect = storage("sessionStorage", REDIRECT_SESSION_KEY);
    var currentUri = uriActual();
    cleanCallbackUrl();
    if (!receivedState || !expectedState || receivedState !== expectedState || !verifier || !clientId ||
        !expectedRedirect || expectedRedirect !== currentUri) {
      limpiarOAuthTemporal();
      setStatus("No se pudo validar el retorno de Spotify. Vuelve a vincular la cuenta.", true);
      return true;
    }
    setStatus("Completando la conexión con Spotify…", false);
    var body = new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code: code,
      redirect_uri: expectedRedirect,
      code_verifier: verifier
    });
    fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() })
      .then(function (response) {
        return response.json().then(function (data) {
          if (!response.ok) throw new Error(data.error_description || data.error || "Spotify rechazó el intercambio del código.");
          return data;
        });
      })
      .then(function (tokens) {
        limpiarOAuthTemporal();
        if (!tokens.access_token) throw new Error("Spotify no devolvió un token de acceso.");
        saveSession({ access_token: tokens.access_token, refresh_token: tokens.refresh_token || "", expires_at: Date.now() + Number(tokens.expires_in || 3600) * 1000, token_type: tokens.token_type || "Bearer" });
        setStatus("Cuenta vinculada. Preparando el reproductor…", false);
        startSdk();
        loadPlaylists();
        loadUserProfile();
      })
      .catch(function (error) { setStatus("No se pudo completar la conexión: " + error.message, true); });
    return true;
  }

  function refreshToken() {
    if (!session || !session.refresh_token) return Promise.reject(new Error("La sesión de Spotify expiró. Vuelve a vincular la cuenta."));
    var body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: session.refresh_token, client_id: clientId });
    return fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() })
      .then(function (response) {
        return response.json().then(function (data) {
          if (!response.ok) throw new Error(data.error_description || data.error || "Spotify no pudo renovar la sesión.");
          return data;
        });
      })
      .then(function (data) {
        session = { access_token: data.access_token, refresh_token: data.refresh_token || session.refresh_token, expires_at: Date.now() + Number(data.expires_in || 3600) * 1000, token_type: data.token_type || "Bearer" };
        storage("sessionStorage", TOKEN_KEY, JSON.stringify(session));
        return session.access_token;
      });
  }

  function token() {
    if (!session || !session.access_token) return Promise.reject(new Error("Vincula primero tu cuenta de Spotify."));
    if (session.expires_at - Date.now() < 60000) return refreshToken();
    return Promise.resolve(session.access_token);
  }

  function api(path, options, canRetry, retryCount) {
    options = options || {};
    retryCount = retryCount || 0;
    return token().then(function (accessToken) {
      var headers = Object.assign({}, options.headers || {}, { Authorization: "Bearer " + accessToken });
      if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
      return fetch(/^https:\/\//.test(path) ? path : "https://api.spotify.com/v1" + path, Object.assign({}, options, { headers: headers }));
    }).then(function (response) {
      if (response.status === 401 && canRetry !== false) return refreshToken().then(function () { return api(path, options, false, retryCount); });
      if (response.status === 204) return null;
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (!response.ok) {
          var detail = "";
          if (response.status === 429) {
            var reason = data && data.error && data.error.reason;
            if (reason === "QUOTA_EXCEEDED") {
              throw new Error("Límite de cuota excedido (QUOTA_EXCEEDED). Peticiones detenidas.");
            }
            var retryHeader = response.headers && response.headers.get ? response.headers.get("Retry-After") : null;
            var retrySecs = retryHeader ? parseInt(retryHeader, 10) : 1;
            if (retryCount < 2 && !isNaN(retrySecs) && retrySecs > 0) {
              return new Promise(function (resolve) {
                setTimeout(function () {
                  resolve(api(path, options, canRetry, retryCount + 1));
                }, Math.min(retrySecs, 10) * 1000);
              });
            }
            detail = "Demasiadas solicitudes (HTTP 429). Espera un momento antes de reintentar.";
          } else if (response.status === 403) {
            detail = "Acceso denegado (HTTP 403). Comprueba: 1) Usuario en lista User Management. 2) Propietario con Premium. 3) Scopes otorgados. 4) Premium para reproducir.";
          } else if (response.status === 400) {
            detail = "Solicitud incorrecta (HTTP 400). Comprueba los datos introducidos.";
          } else if (response.status === 404) {
            detail = "Recurso no encontrado (HTTP 404).";
          } else if (response.status >= 500) {
            detail = "Servidor de Spotify no disponible (HTTP " + response.status + "). Reintenta más tarde.";
          } else {
            detail = data && data.error && (data.error.message || data.error) || "Solicitud rechazada (HTTP " + response.status + ").";
          }
          throw new Error(String(detail));
        }
        return data;
      });
    });
  }

  function loadUserProfile() {
    var userInfoBox = document.getElementById("spotify-usuario-info");
    var userName = document.getElementById("spotify-usuario-nombre");
    var userAvatar = document.getElementById("spotify-avatar");
    if (!userInfoBox || !userName) return;
    api("/me").then(function (user) {
      if (!user) return;
      var name = user.display_name || user.id || "Usuario de Spotify";
      userName.textContent = "Conectado como: " + name;
      var images = user.images || [];
      if (images.length && userAvatar) {
        userAvatar.src = images[0].url;
        userAvatar.hidden = false;
      } else if (userAvatar) {
        userAvatar.hidden = true;
      }
      userInfoBox.hidden = false;
    }).catch(function () {
      if (userInfoBox) userInfoBox.hidden = true;
    });
  }

  function openLogin() {
    clientId = clientInput.value.trim();
    if (!clientId) { setStatus("Introduce y guarda el Client ID de Spotify.", true); clientInput.focus(); return; }
    if (window.location.protocol === "file:" || !window.crypto || !window.crypto.subtle) {
      setStatus("OAuth PKCE requiere el servidor HTTP local o la página HTTPS publicada; no funciona desde file://.", true);
      return;
    }
    var local = esEntornoLocal();
    var redirect = redirectUri();
    if (!validarRedirect(redirect, local)) {
      setStatus(local
        ? "La Redirect URI local debe coincidir con esta página y usar HTTP en 127.0.0.1."
        : "Configura la Redirect URI HTTPS de producción para esta misma ruta del sitio.", true);
      return;
    }
    storage("localStorage", CLIENT_KEY, clientId);
    guardarRedirects();
    var verifier = randomVerifier();
    var state = randomVerifier().slice(0, 32);
    Promise.resolve().then(function () { return sha256(verifier); }).then(function (challenge) {
      storage("sessionStorage", VERIFIER_KEY, verifier);
      storage("sessionStorage", OAUTH_STATE_KEY, state);
      storage("sessionStorage", REDIRECT_SESSION_KEY, redirect);
      var url = new URL("https://accounts.spotify.com/authorize");
      url.search = new URLSearchParams({ response_type: "code", client_id: clientId, scope: SCOPES.join(" "), redirect_uri: redirect, state: state, code_challenge_method: "S256", code_challenge: challenge, show_dialog: "true" }).toString();
      window.location.assign(url.toString());
    }).catch(function () { setStatus("Este navegador no pudo preparar la verificación segura PKCE.", true); });
  }

  function artists(track) { return (track.artists || []).map(function (artist) { return artist.name; }).join(", "); }
  function coverOf(item) {
    var images = item.images || item.album && item.album.images || [];
    return images.length ? images[images.length > 1 ? 1 : 0].url : "";
  }

  function listItem(item, isTrack) {
    var row = document.createElement("article");
    row.className = "spotify-item";
    var image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    var cover = coverOf(item);
    image.hidden = !cover;
    if (cover) image.src = cover;
    row.appendChild(image);
    var details = document.createElement("div");
    var title = document.createElement("strong");
    title.textContent = item.name || "Sin título";
    var subtitle = document.createElement("span");
    subtitle.textContent = isTrack ? artists(item) : (item.owner && item.owner.display_name ? "De " + item.owner.display_name : "Playlist");
    details.appendChild(title);
    details.appendChild(subtitle);
    row.appendChild(details);
    var play = document.createElement("button");
    play.type = "button";
    play.className = "spotify-boton spotify-play";
    play.textContent = "Reproducir";
    play.addEventListener("click", function () {
      var selection = isTrack ? { uris: [item.uri] } : { context_uri: item.uri };
      playSelection(selection, play);
    });
    row.appendChild(play);
    if (item.external_urls && item.external_urls.spotify) {
      var external = document.createElement("a");
      external.href = item.external_urls.spotify;
      external.target = "_blank";
      external.rel = "noopener";
      external.textContent = "Abrir";
      external.setAttribute("aria-label", "Abrir " + (item.name || "elemento") + " en Spotify");
      row.appendChild(external);
    }
    return row;
  }

  function showListMessage(target, message) {
    target.textContent = message;
  }

  function loadPlaylists() {
    var target = document.getElementById("spotify-playlists");
    showListMessage(target, "Cargando playlists…");
    api("/me/playlists?limit=50&offset=0").then(function (result) {
      target.textContent = "";
      var items = result && result.items || [];
      if (!items.length) { showListMessage(target, "No se encontraron playlists disponibles."); return; }
      items.forEach(function (item) { target.appendChild(listItem(item, false)); });
      if (result.next) {
        var note = document.createElement("p");
        note.className = "en-ajustes-ayuda";
        note.textContent = "Se muestran las primeras " + items.length + " playlists.";
        target.appendChild(note);
      }
    }).catch(function (error) { showListMessage(target, "No se pudieron cargar las playlists: " + error.message); });
  }

  function searchTracks(query) {
    var target = document.getElementById("spotify-resultados");
    showListMessage(target, "Buscando…");
    api("/search?" + new URLSearchParams({ q: query, type: "track", limit: "10" }).toString()).then(function (result) {
      target.textContent = "";
      var items = result && result.tracks && result.tracks.items || [];
      if (!items.length) { showListMessage(target, "No hay resultados para esa búsqueda."); return; }
      items.forEach(function (item) { target.appendChild(listItem(item, true)); });
    }).catch(function (error) { showListMessage(target, "No se pudo buscar: " + error.message); });
  }

  function formatTime(ms) {
    var total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
  }

  function paintProgress() {
    var slider = document.getElementById("spotify-progreso");
    var duration = playbackState && playbackState.duration || 0;
    var position = progressPosition;
    if (playbackState && !playbackState.paused && progressStartedAt) position += Date.now() - progressStartedAt;
    position = duration ? Math.min(duration, position) : 0;
    slider.max = String(Math.max(1, duration));
    if (!slider.matches || !slider.matches(":active")) slider.value = String(position);
    slider.setAttribute("aria-valuetext", formatTime(position));
    document.getElementById("spotify-tiempo").textContent = formatTime(position) + " / " + formatTime(duration);
  }

  function paintTrack(state) {
    playbackState = state || null;
    var track = state && state.track_window && state.track_window.current_track;
    var image = document.getElementById("spotify-portada");
    var title = document.getElementById("spotify-cancion");
    var artist = document.getElementById("spotify-artistas");
    var controls = ["spotify-anterior", "spotify-pausa", "spotify-siguiente"];
    controls.forEach(function (id) { document.getElementById(id).disabled = !state; });
    if (track) {
      title.textContent = track.name;
      artist.textContent = (track.artists || []).map(function (a) { return a.name; }).join(", ");
      var images = track.album && track.album.images || [];
      image.hidden = !images.length;
      if (images.length) image.src = images[0].url;
    } else {
      title.textContent = deviceId ? "Elige una canción o playlist" : "Reproductor esperando conexión";
      artist.textContent = "";
      image.hidden = true;
    }
    document.getElementById("spotify-pausa").textContent = state && !state.paused ? "❚❚" : "▶";
    progressPosition = state && state.position || 0;
    progressStartedAt = state && !state.paused ? Date.now() : 0;
    paintProgress();
    if (progressTimer) window.clearInterval(progressTimer);
    progressTimer = state && !state.paused ? window.setInterval(paintProgress, 1000) : null;
  }

  function startSdk() {
    if (player || sdkLoading || !session) return;
    sdkLoading = true;
    window.onSpotifyWebPlaybackSDKReady = function () {
      sdkLoading = false;
      if (player || !window.Spotify || !window.Spotify.Player) return;
      player = new window.Spotify.Player({
        name: "Entre Nosotros",
        getOAuthToken: function (callback) { token().then(callback).catch(function (error) { setStatus(error.message, true); }); },
        volume: volume
      });
      player.addListener("ready", function (event) {
        deviceId = event.device_id;
        setStatus("Spotify conectado. Selecciona una canción o playlist para reproducir.", false);
        document.getElementById("spotify-pausa").disabled = false;
      });
      player.addListener("not_ready", function () {
        deviceId = null;
        setStatus("El dispositivo Spotify quedó desconectado. Comprueba la conexión y vuelve a intentarlo.", true);
        paintTrack(null);
      });
      player.addListener("player_state_changed", paintTrack);
      player.addListener("initialization_error", function (event) { setStatus("No se pudo iniciar Web Playback SDK: " + event.message, true); });
      player.addListener("authentication_error", function (event) { setStatus("Spotify rechazó la autenticación del reproductor: " + event.message, true); });
      player.addListener("account_error", function (event) { setStatus("Web Playback SDK requiere Spotify Premium: " + event.message, true); });
      player.addListener("playback_error", function (event) { setStatus("Spotify no pudo iniciar esa reproducción: " + event.message + ". Comprueba Premium y el dispositivo activo.", true); });
      player.connect().then(function (connected) {
        if (!connected) setStatus("No se pudo conectar el reproductor Spotify de este navegador.", true);
      });
      player.setVolume(volume);
    };
    var script = document.createElement("script");
    script.src = "https://sdk.scdn.co/spotify-player.js";
    script.async = true;
    script.onerror = function () {
      sdkLoading = false;
      setStatus("No se pudo cargar el Web Playback SDK. Revisa la conexión y vuelve a abrir este panel.", true);
    };
    document.head.appendChild(script);
  }

  function playSelection(selection, button) {
    if (window.EN_AJUSTES && typeof window.EN_AJUSTES.musicaActiva === "function" && !window.EN_AJUSTES.musicaActiva()) {
      setStatus("La música está desactivada en Ajustes. Actívala antes de reproducir.", true);
      return;
    }
    if (!deviceId) {
      setStatus("El reproductor aún no está listo. Espera a que Spotify lo conecte y vuelve a pulsar Reproducir.", true);
      return;
    }
    if (button) button.disabled = true;
    api("/me/player/play?device_id=" + encodeURIComponent(deviceId), { method: "PUT", body: JSON.stringify(selection) })
      .then(function () { setStatus("Reproducción enviada a Spotify.", false); })
      .catch(function (error) { setStatus("No se pudo reproducir. Esta función puede requerir Premium: " + error.message, true); })
      .finally(function () { if (button) button.disabled = false; });
  }

  function runControl(method) {
    if (!player || !deviceId || typeof player[method] !== "function") return Promise.resolve(false);
    return Promise.resolve(player[method]()).then(function () { return true; }).catch(function (error) { setStatus("Spotify no pudo ejecutar el control: " + error.message, true); return false; });
  }

  function saveClientId() {
    var nextId = clientInput.value.trim();
    var old = storage("localStorage", CLIENT_KEY) || "";
    if (old !== nextId) unlink(false);
    clientId = nextId;
    storage("localStorage", CLIENT_KEY, clientId || null);
    guardarRedirects();
    paintConnection();
    setStatus(clientId
      ? "Client ID y Redirect URI guardados en este navegador."
      : "Redirect URI guardadas. Añade el Client ID público para vincular Spotify.", false);
  }

  function unlink(showMessage) {
    if (player) { player.disconnect(); player = null; }
    if (progressTimer) window.clearInterval(progressTimer);
    progressTimer = null;
    deviceId = null;
    playbackState = null;
    session = null;
    sdkLoading = false;
    storage("sessionStorage", TOKEN_KEY, null);
    limpiarOAuthTemporal();
    var userInfoBox = document.getElementById("spotify-usuario-info");
    var userName = document.getElementById("spotify-usuario-nombre");
    var userAvatar = document.getElementById("spotify-avatar");
    if (userInfoBox) userInfoBox.hidden = true;
    if (userName) userName.textContent = "";
    if (userAvatar) { userAvatar.src = ""; userAvatar.hidden = true; }
    paintTrack(null);
    paintConnection();
    if (showMessage) setStatus("Cuenta desvinculada de esta aplicación. Para retirar el acceso OAuth, revócalo también desde la configuración de tu cuenta Spotify.", false);
  }

  var openButton = document.createElement("button");
  openButton.type = "button";
  openButton.id = "spotify-abrir";
  openButton.textContent = "♫";
  openButton.title = "Abrir Spotify";
  openButton.setAttribute("aria-label", "Abrir Spotify");
  var playerBar = document.getElementById("reproductor");
  if (playerBar) playerBar.appendChild(openButton);
  openButton.addEventListener("click", function () {
    showDialog();
    if (session) startSdk();
  });
  document.getElementById("spotify-cerrar").addEventListener("click", closeDialog);
  dialogo.addEventListener("click", function (event) { if (event.target === dialogo) closeDialog(); });
  clientInput.addEventListener("input", function () {
    clientId = clientInput.value.trim();
    paintConnection();
  });
  document.getElementById("spotify-guardar-id").addEventListener("click", saveClientId);
  linkButton.addEventListener("click", openLogin);
  unlinkButton.addEventListener("click", function () { unlink(true); });
  document.getElementById("spotify-busqueda").addEventListener("submit", function (event) {
    event.preventDefault();
    var query = document.getElementById("spotify-consulta").value.trim();
    if (query) searchTracks(query);
    else showListMessage(document.getElementById("spotify-resultados"), "Escribe una canción o artista para buscar.");
  });
  document.getElementById("spotify-anterior").addEventListener("click", function () { runControl("previousTrack"); });
  document.getElementById("spotify-pausa").addEventListener("click", function () { runControl("togglePlay"); });
  document.getElementById("spotify-siguiente").addEventListener("click", function () { runControl("nextTrack"); });
  document.getElementById("spotify-progreso").addEventListener("change", function (event) {
    var position = Number(event.target.value);
    if (player && deviceId) Promise.resolve(player.seek(position)).catch(function (error) { setStatus("No se pudo cambiar la posición: " + error.message, true); });
  });

  window.SPOTIFY = {
    volumen: function (value) {
      if (typeof value !== "number" || !isFinite(value)) return volume;
      volume = Math.max(0, Math.min(1, value));
      if (player) player.setVolume(volume);
      return volume;
    },
    pausar: function () { return runControl("pause"); },
    reanudar: function () { return runControl("resume"); },
    sonando: function () { return !!(playbackState && !playbackState.paused); },
    hayDispositivo: function () { return !!deviceId; },
    entorno: function () { return esEntornoLocal() ? "local" : "producción"; },
    redirectUri: redirectUri,
    cerrarDialogo: closeDialog
  };

  clientId = storage("localStorage", CLIENT_KEY) || "";
  clientInput.value = clientId;
  var savedRedirects = leerRedirects();
  redirectLocalInput.value = savedRedirects.local || (esEntornoLocal() && uriActual() ? uriActual() : REDIRECT_LOCAL_FALLBACK);
  redirectProductionInput.value = savedRedirects.production || (!esEntornoLocal() && window.location.protocol === "https:" ? uriActual() : "");
  session = readSession();
  volume = window.MUSICA && typeof window.MUSICA.volumen === "function" ? window.MUSICA.volumen() : volume;
  paintConnection();
  var hasCallback = callbackError();
  if (!hasCallback && session) { startSdk(); loadPlaylists(); loadUserProfile(); }
})();
