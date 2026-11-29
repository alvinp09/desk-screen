/* Desk Screen - ES5 only (Android 4.4 browser). No fetch, Promise, let/const,
   arrow functions or template strings. */
(function () {
  "use strict";

  var MIN = 60 * 1000;
  var REFRESH = { weather: 15 * MIN, alerts: 10 * MIN, radar: 10 * MIN, data: 30 * MIN, locate: 6 * 60 * MIN, reload: 6 * 60 * MIN };
  var RADAR_ZOOM = 7;
  var NEWS_PER_PAGE = 6;
  var NEWS_PAGE_MS = 20 * 1000;
  // screensaver after this long without a touch; override with ?idle=<minutes> in the address
  var IDLE_MS = (parseFloat((/[?&]idle=([\d.]+)/.exec(location.search) || [])[1]) || 10) * MIN;

  var state = { lat: null, lon: null, name: null, source: null, newsPage: 0, news: [], frames: [], frame: 0 };
  var errors = {};

  // ------------------------------------------------------------ helpers
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function store(key, val) {
    try {
      if (val === undefined) { return JSON.parse(localStorage.getItem("ds." + key)); }
      if (val === null) { localStorage.removeItem("ds." + key); } else { localStorage.setItem("ds." + key, JSON.stringify(val)); }
    } catch (e) { return null; }
  }
  function getJSON(url, ok, fail) {
    var x = new XMLHttpRequest();
    x.open("GET", url, true);
    x.timeout = 20000;
    x.onreadystatechange = function () {
      if (x.readyState !== 4) { return; }
      if (x.status >= 200 && x.status < 300) {
        var d;
        try { d = JSON.parse(x.responseText); } catch (e) { if (fail) { fail("bad JSON"); } return; }
        ok(d);
      } else if (fail) { fail("HTTP " + x.status); }
    };
    x.ontimeout = function () { if (fail) { fail("timeout"); } };
    try { x.send(); } catch (e) { if (fail) { fail(String(e)); } }
  }
  function note(key, msg) {
    if (msg) { errors[key] = msg; } else { delete errors[key]; }
    var parts = [];
    for (var k in errors) { if (errors.hasOwnProperty(k)) { parts.push(k + ": " + errors[k]); } }
    $("status").innerHTML = parts.length ? "! " + esc(parts.join("  |  ")) : "";
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function hour12(h) { var x = h % 12; return x === 0 ? 12 : x; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function compass(deg) {
    var d = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return d[Math.round(deg / 45) % 8];
  }
  function ago(t) {
    if (!t) { return ""; }
    var m = Math.round((Date.now() / 1000 - t) / 60);
    if (m < 60) { return Math.max(m, 1) + "m ago"; }
    if (m < 1440) { return Math.round(m / 60) + "h ago"; }
    return Math.round(m / 1440) + "d ago";
  }
  // Open-Meteo times come back as local "YYYY-MM-DDTHH:MM" strings.
  function parseLocal(s) {
    var p = s.split(/[-T:]/);
    return new Date(+p[0], +p[1] - 1, +p[2], +(p[3] || 0), +(p[4] || 0));
  }

  // WMO weather codes -> label + pixel icon name (see sprites.js)
  function wmo(code, isDay) {
    var night = isDay === 0;
    var clear = night ? "moon" : "sun", partly = night ? "cloud" : "partly";
    var t = {
      0: ["Clear", clear], 1: ["Mostly clear", clear], 2: ["Partly cloudy", partly], 3: ["Overcast", "cloud"],
      45: ["Fog", "fog"], 48: ["Freezing fog", "fog"],
      51: ["Light drizzle", "rain"], 53: ["Drizzle", "rain"], 55: ["Heavy drizzle", "rain"],
      56: ["Freezing drizzle", "rain"], 57: ["Freezing drizzle", "rain"],
      61: ["Light rain", "rain"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"],
      66: ["Freezing rain", "rain"], 67: ["Freezing rain", "rain"],
      71: ["Light snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy snow", "snow"], 77: ["Snow grains", "snow"],
      80: ["Light showers", "rain"], 81: ["Showers", "rain"], 82: ["Heavy showers", "rain"],
      85: ["Snow showers", "snow"], 86: ["Snow showers", "snow"],
      95: ["Thunderstorm", "storm"], 96: ["T-storm, hail", "storm"], 99: ["T-storm, hail", "storm"]
    };
    return t[code] || ["--", "cloud"];
  }

  // JRPG-style text box: types the buddy's line out a letter at a time
  var typing = null;
  function typeSay(text) {
    clearInterval(typing);
    var el = $("buddySay"), n = 0;
    $("buddyMore").className = "more blink hidden";
    typing = setInterval(function () {
      n++;
      el.innerHTML = esc(text.slice(0, n));
      if (n >= text.length) { clearInterval(typing); $("buddyMore").className = "more blink"; }
    }, 45);
  }

  // ------------------------------------------------------------- clock
  function tick() {
    var d = new Date();
    // the colon blinks like an old digital clock
    $("time").innerHTML = hour12(d.getHours()) + (d.getSeconds() % 2 ? "&nbsp;" : ":") + pad(d.getMinutes());
    $("ampm").innerHTML = d.getHours() < 12 ? "AM" : "PM";
    $("date").innerHTML = DAYS_LONG[d.getDay()] + ", " + MONTHS[d.getMonth()] + " " + d.getDate();
    $("svTime").innerHTML = hour12(d.getHours()) + ":" + pad(d.getMinutes());
    $("svAmpm").innerHTML = $("ampm").innerHTML;
    $("svDate").innerHTML = $("date").innerHTML;
  }

  // -------------------------------------------------------- screensaver
  var idleTimer = null;
  function showSaver() {
    $("saver").className = "saver";
    drift();
  }
  function wake() {
    // the tap that dismisses the saver shouldn't also press whatever is under it
    if ($("saver").className === "saver") { state.wokeAt = Date.now(); }
    $("saver").className = "saver hidden";
    clearTimeout(idleTimer);
    idleTimer = setTimeout(showSaver, IDLE_MS);
  }
  // nudge the saver around a little each minute so nothing sits in one spot
  function drift() {
    var x = Math.round((Math.random() - 0.5) * 120), y = Math.round((Math.random() - 0.5) * 80);
    var t = "translate(" + x + "px," + y + "px)";
    $("sv").style.webkitTransform = t; $("sv").style.transform = t;
  }

  // ----------------------------------------------------------- location
  // Order: manual city (saved on this tablet) -> GPS/Wi-Fi -> IP estimate.
  function setPlace(lat, lon, name, source) {
    state.lat = Math.round(lat * 100) / 100;   // ~1 km is plenty for weather
    state.lon = Math.round(lon * 100) / 100;
    state.source = source;
    store("place", { lat: state.lat, lon: state.lon, name: name, source: source, at: Date.now() });
    showName(name);
    if (!name) { reverseName(); }
    refreshAll();
  }
  function showName(name) {
    state.name = name;
    var src = { manual: "SET", gps: "GPS", ip: "IP" }[state.source] || "LOC";
    $("loc").innerHTML = '<span class="tag">' + src + '</span> ' + esc(name || (state.lat + ", " + state.lon));
    $("svLoc").innerHTML = esc(name || "");
  }
  function reverseName() {
    getJSON("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en&latitude=" + state.lat + "&longitude=" + state.lon,
      function (d) {
        var n = d.city || d.locality || "";
        var r = d.countryCode === "US" ? (d.principalSubdivisionCode || "").replace("US-", "") : d.countryName;
        n = n ? n + (r ? ", " + r : "") : r;
        if (n) { saveName(n); } else { nwsName(); }
      }, nwsName);
  }
  // Fallback for browsers that can't reach BigDataCloud (Android 4.4 lacks its root CA):
  // the National Weather Service names the nearest town (US only).
  function nwsName() {
    getJSON("https://api.weather.gov/points/" + state.lat + "," + state.lon, function (d) {
      var p = d.properties && d.properties.relativeLocation && d.properties.relativeLocation.properties;
      if (p && p.city) { saveName(p.city + ", " + p.state); }
    }, function () {});
  }
  function saveName(n) {
    showName(n);
    var p = store("place"); if (p) { p.name = n; store("place", p); }
  }
  function locate() {
    var manual = store("manual");
    if (manual) { setPlace(manual.lat, manual.lon, manual.name, "manual"); return; }
    var cached = store("place");
    if (cached && cached.source !== "manual" && Date.now() - cached.at < REFRESH.locate) {
      state.source = cached.source;
      state.lat = cached.lat; state.lon = cached.lon;
      showName(cached.name);
      if (!cached.name) { reverseName(); }
      refreshAll();
      return;
    }
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(function (p) {
        note("location", null);
        setPlace(p.coords.latitude, p.coords.longitude, null, "gps");
      }, function (e) {
        note("location", "GPS unavailable (" + (e && e.code) + "), using IP");
        ipLocate(cached);
      }, { enableHighAccuracy: false, timeout: 30000, maximumAge: 30 * MIN });
    } else {
      ipLocate(cached);
    }
  }
  function ipLocate(cached) {
    // Without coordinates BigDataCloud estimates from the connection's IP.
    getJSON("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en", function (d) {
      if (d.latitude == null) { return; }
      var r = d.countryCode === "US" ? (d.principalSubdivisionCode || "").replace("US-", "") : d.countryName;
      setPlace(d.latitude, d.longitude, (d.city || d.locality || "") + (r ? ", " + r : ""), "ip");
    }, function (e) {
      note("location", "could not locate (" + e + ")");
      if (cached) { state.lat = cached.lat; state.lon = cached.lon; state.source = cached.source; showName(cached.name); refreshAll(); }
    });
  }
  function askCity() {
    var cur = store("manual");
    var q = window.prompt("City for weather (leave blank to use this tablet's location):", cur ? cur.name : "");
    if (q === null) { return; }
    q = q.replace(/^\s+|\s+$/g, "");
    if (!q) { store("manual", null); store("place", null); locate(); return; }
    getJSON("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=" + encodeURIComponent(q.split(",")[0]), function (d) {
      var r = d.results && d.results[0];
      if (!r) { window.alert("Couldn't find \"" + q + "\""); return; }
      var name = r.name + ", " + (r.country_code === "US" ? (r.admin1 || "") : r.country);
      store("manual", { lat: r.latitude, lon: r.longitude, name: name });
      setPlace(r.latitude, r.longitude, name, "manual");
    }, function (e) { window.alert("Lookup failed: " + e); });
  }

  // ------------------------------------------------------------ weather
  function loadWeather() {
    if (state.lat == null) { return; }
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + state.lat + "&longitude=" + state.lon +
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation" +
      "&hourly=temperature_2m,weather_code,precipitation_probability,is_day" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max" +
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=auto&forecast_days=6";
    getJSON(url, function (d) { note("weather", null); store("wx", d); renderWeather(d); },
      function (e) {
        note("weather", e + ", retrying");
        var c = store("wx"); if (c) { renderWeather(c); }
        if (!state.wxRetry) { state.wxRetry = setTimeout(function () { state.wxRetry = null; loadWeather(); }, MIN); }
      });
  }
  function renderWeather(d) {
    var c = d.current, w = wmo(c.weather_code, c.is_day);
    $("wxIcon").innerHTML = Sprites.icon(w[1], 4);
    $("wxTemp").innerHTML = Math.round(c.temperature_2m);
    $("wxDesc").innerHTML = esc(w[0]);
    $("wxFeels").innerHTML = "Feels " + Math.round(c.apparent_temperature) + "&deg; &middot; H " +
      Math.round(d.daily.temperature_2m_max[0]) + "&deg; L " + Math.round(d.daily.temperature_2m_min[0]) + "&deg;";

    $("svIcon").innerHTML = Sprites.icon(w[1], 6);
    $("svTemp").innerHTML = Math.round(c.temperature_2m);
    $("svDesc").innerHTML = esc(w[0]);
    $("svHL").innerHTML = "H " + Math.round(d.daily.temperature_2m_max[0]) + "&deg;  L " + Math.round(d.daily.temperature_2m_min[0]) +
      "&deg;  &middot;  Feels like " + Math.round(c.apparent_temperature) + "&deg;";

    var sr = parseLocal(d.daily.sunrise[0]), ss = parseLocal(d.daily.sunset[0]);
    function hm(t) { return hour12(t.getHours()) + ":" + pad(t.getMinutes()); }
    $("wxStats").innerHTML =
      "<span>Humidity <b>" + c.relative_humidity_2m + "%</b></span>" +
      "<span>Wind <b>" + Math.round(c.wind_speed_10m) + " mph " + compass(c.wind_direction_10m) + "</b></span>" +
      "<span>Gusts <b>" + Math.round(c.wind_gusts_10m) + " mph</b></span>" +
      "<span>UV max <b>" + Math.round(d.daily.uv_index_max[0]) + "</b></span>" +
      "<span>Sunrise <b>" + hm(sr) + "</b></span>" +
      "<span>Sunset <b>" + hm(ss) + "</b></span>";

    // next 6 hours (every 2h) from now
    var now = new Date(), h = d.hourly, html = "", shown = 0;
    for (var i = 0; i < h.time.length && shown < 6; i++) {
      var t = parseLocal(h.time[i]);
      if (t.getTime() < now.getTime() - 30 * MIN) { continue; }
      if (shown > 0 && t.getHours() % 2) { continue; }
      var hw = wmo(h.weather_code[i], h.is_day[i]);
      html += "<div>" + (shown === 0 ? "Now" : hour12(t.getHours()) + (t.getHours() < 12 ? "a" : "p")) +
        Sprites.icon(hw[1], 2) + "<b>" + Math.round(h.temperature_2m[i]) + "&deg;</b>" +
        '<span class="rain">' + (h.precipitation_probability[i] || 0) + "%</span></div>";
      shown++;
    }
    $("wxHours").innerHTML = html;

    var dl = d.daily; html = "";
    for (var j = 1; j < dl.time.length; j++) {
      var dd = parseLocal(dl.time[j]), dw = wmo(dl.weather_code[j], 1);
      html += "<div>" + DAYS[dd.getDay()] + Sprites.icon(dw[1], 2) + "<b>" + Math.round(dl.temperature_2m_max[j]) +
        '&deg; <span class="lo">' + Math.round(dl.temperature_2m_min[j]) + "&deg;</span></b>" +
        '<span class="rain">' + (dl.precipitation_probability_max[j] || 0) + "%</span></div>";
    }
    $("wxDays").innerHTML = html;

    // the weather buddy dresses for the current conditions
    var line = Sprites.setWeather({ code: c.weather_code, temp: c.temperature_2m, isDay: c.is_day,
      wind: c.wind_speed_10m, gust: c.wind_gusts_10m });
    if (line !== state.buddyLine) { state.buddyLine = line; typeSay(line); }
  }

  // ------------------------------------------------------------- alerts
  // National Weather Service alerts (US only; silently skipped elsewhere).
  function loadAlerts() {
    if (state.lat == null) { return; }
    getJSON("https://api.weather.gov/alerts/active?point=" + state.lat + "," + state.lon, function (d) {
      var f = d.features || [], box = $("alert");
      if (!f.length) { box.className = "alert hidden"; $("svAlert").className = "sv-alert hidden"; return; }
      var order = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3, Unknown: 4 };
      f.sort(function (a, b) { return (order[a.properties.severity] || 4) - (order[b.properties.severity] || 4); });
      var p = f[0].properties;
      box.innerHTML = "&#9888; <b>" + esc(p.event) + "</b> &mdash; " + esc(p.headline || "") +
        (f.length > 1 ? "  (+" + (f.length - 1) + " more)" : "");
      box.className = "alert";
      $("svAlert").innerHTML = "&#9888; " + esc(p.event);
      $("svAlert").className = "sv-alert";
    }, function () { $("alert").className = "alert hidden"; $("svAlert").className = "sv-alert hidden"; });
  }

  // -------------------------------------------------------------- radar
  // Esri dark basemap + RainViewer radar frames + Esri labels, 3x3 tiles centred on us.
  var ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/";
  function tileXY(lat, lon, z) {
    var n = Math.pow(2, z), r = lat * Math.PI / 180;
    return { x: (lon + 180) / 360 * n, y: (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n };
  }
  function loadRadar() {
    if (state.lat == null) { return; }
    getJSON("https://api.rainviewer.com/public/weather-maps.json", function (d) {
      note("radar", null);
      var past = (d.radar && d.radar.past) || [];
      state.frames = past.slice(-6);
      drawMap(d.host);
    }, function (e) { note("radar", e); drawMap(null); });
  }
  function drawMap(host) {
    state.radarHost = host;
    var map = $("map"), W = map.clientWidth, H = map.clientHeight;
    var t = tileXY(state.lat, state.lon, RADAR_ZOOM);
    var cx = Math.floor(t.x), cy = Math.floor(t.y);
    var offX = W / 2 - (t.x - cx) * 256, offY = H / 2 - (t.y - cy) * 256;
    var html = '<div class="dot"></div>', labels = "";
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        var x = cx + dx, y = cy + dy, l = offX + dx * 256, tp = offY + dy * 256;
        var pos = ' style="left:' + Math.round(l) + "px;top:" + Math.round(tp) + 'px"';
        var zyx = "/MapServer/tile/" + RADAR_ZOOM + "/" + y + "/" + x;
        html += '<img class="base" src="' + ESRI + "World_Dark_Gray_Base" + zyx + '"' + pos + ">";
        for (var f = 0; host && f < state.frames.length; f++) {
          html += '<img class="rad rf' + f + '"' + pos.replace('"', '"display:none;') + ' src="' + host + state.frames[f].path +
            "/256/" + RADAR_ZOOM + "/" + x + "/" + y + '/2/1_1.png">';
        }
        labels += '<img class="lbl" src="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places' + zyx + '"' + pos + ">";
      }
    }
    map.innerHTML = html + labels + '<div class="attr">Esri, RainViewer</div>';
    state.frame = state.frames.length - 1;
    showFrame();
  }
  function showFrame() {
    var n = state.frames.length;
    if (!n) { $("radarTime").innerHTML = ""; return; }
    var imgs = $("map").getElementsByTagName("img");
    for (var i = 0; i < imgs.length; i++) {
      var m = /rf(\d+)/.exec(imgs[i].className);
      if (m) { imgs[i].style.display = (+m[1] === state.frame) ? "block" : "none"; }
    }
    var d = new Date(state.frames[state.frame].time * 1000);
    $("radarTime").innerHTML = hour12(d.getHours()) + ":" + pad(d.getMinutes()) + (state.frame === n - 1 ? " (latest)" : "");
  }
  function animate() {
    // one perpetual loop; it idles while there are fewer than 2 frames
    var n = state.frames.length;
    if (n < 2) { setTimeout(animate, 5000); return; }
    state.frame = (state.frame + 1) % n;
    showFrame();
    // hold on the latest frame a little longer
    setTimeout(animate, state.frame === n - 1 ? 2500 : 600);
  }

  // ------------------------------------------------- verse + tech news
  function loadData() {
    getJSON("data/verse.json?t=" + Date.now(), function (d) {
      note("verse", null);
      var v = d.days[ymd(new Date())];
      if (!v) { var k = Object.keys(d.days).sort(); v = d.days[k[k.length - 1]]; }
      if (v) { $("verseText").innerHTML = esc(v.text); $("verseRef").innerHTML = "&mdash; " + esc(v.ref) + " (" + esc(d.translation) + ")"; }
      $("verseTr").innerHTML = esc(d.translation || "");
    }, function (e) { note("verse", e); });
    getJSON("data/news.json?t=" + Date.now(), function (d) {
      note("news", null);
      state.news = d.items || [];
      renderNews();
    }, function (e) { note("news", e); });
  }
  function renderNews() {
    var items = state.news, pages = Math.max(1, Math.ceil(items.length / NEWS_PER_PAGE));
    if (state.newsPage >= pages) { state.newsPage = 0; }
    var html = "", start = state.newsPage * NEWS_PER_PAGE;
    for (var i = start; i < Math.min(start + NEWS_PER_PAGE, items.length); i++) {
      html += '<li><div class="t">' + esc(items[i].title) + '</div><div class="m"><b>' + esc(items[i].source) +
        "</b> &middot; " + ago(items[i].time) + "</div></li>";
    }
    $("newsList").innerHTML = html;
    $("newsPage").innerHTML = pages > 1 ? (state.newsPage + 1) + "/" + pages : "";
  }
  function nextNewsPage() { state.newsPage++; renderNews(); }

  // --------------------------------------------------------------- boot
  var started = false;
  function refreshAll() {
    loadWeather(); loadAlerts(); loadRadar();
    if (!started) {
      started = true;
      setInterval(loadWeather, REFRESH.weather);
      setInterval(loadAlerts, REFRESH.alerts);
      setInterval(loadRadar, REFRESH.radar);
      setTimeout(animate, 2500);
    }
  }

  Sprites.mount($("buddy"), 3);
  // the map is sized from the layout, which shifts once the pixel fonts load
  function recenterMap() { if (state.lat != null && state.radarHost !== undefined) { drawMap(state.radarHost); } }
  window.addEventListener("resize", recenterMap);
  setTimeout(recenterMap, 4000);
  tick(); setInterval(tick, 1000);
  loadData(); setInterval(loadData, REFRESH.data);
  setInterval(nextNewsPage, NEWS_PAGE_MS);
  setInterval(function () { store("place", null); locate(); }, REFRESH.locate);
  setTimeout(function () { window.location.reload(); }, REFRESH.reload);  // picks up site updates
  $("loc").onclick = function (e) {
    e.stopPropagation();
    if (Date.now() - (state.wokeAt || 0) < 800) { return; }
    wake(); askCity();
  };
  // any touch counts as activity; a tap on the screensaver dismisses it
  document.addEventListener("touchstart", wake, true);
  document.addEventListener("mousedown", wake, true);
  setInterval(drift, MIN);
  wake();
  // Tap anywhere else to go full screen (hides Chrome's tabs and address bar).
  document.body.onclick = function () {
    var b = document.documentElement;
    var full = document.fullscreenElement || document.webkitFullscreenElement || document.webkitIsFullScreen;
    if (full) { return; }
    if (b.requestFullscreen) { b.requestFullscreen(); }
    else if (b.webkitRequestFullscreen) { b.webkitRequestFullscreen(); }
    else if (b.webkitRequestFullScreen) { b.webkitRequestFullScreen(); }
  };
  locate();
})();
