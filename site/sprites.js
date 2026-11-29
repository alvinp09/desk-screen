/* Pixel art for Desk Screen: weather icons and the weather buddy.
   ES5 only. Everything is drawn from text pixel maps; each character is a
   colour key in PAL ("." is transparent). 16-bit JRPG colours. */
var Sprites = (function () {
  "use strict";

  var PAL = {
    "1": "#14141e",  // outline
    "4": "#ffffff",  // white
    k: "#f7c9a0",    // skin
    h: "#6b3a1e",    // hair
    s: "#d8383a",    // shirt
    p: "#2f4fd0",    // pants
    o: "#e07a00",    // sun outline / rays
    Y: "#ffd84a",    // sun fill
    m: "#c9b24a",    // moon outline
    M: "#fff2a0",    // moon fill
    c: "#4a5a7a",    // cloud outline
    C: "#f2f5ff",    // cloud fill
    d: "#4fb0ff",    // rain drop
    n: "#ffffff",    // snowflake
    z: "#ffd84a",    // lightning
    f: "#c4ccd8",    // fog
    u: "#ffcc2a",    // umbrella
    U: "#b88a00",    // umbrella shade
    q: "#ff5a8a",    // parasol stripe
    j: "#2f8a4a",    // coat
    J: "#1d5a30",    // coat shade
    x: "#ffd84a",    // scarf
    b: "#d83a3a",    // beanie
    w: "#9ad8ff",    // sweat
    g: "#3aa04a",    // grass
    G: "#2a7a36"     // grass shade
  };

  function drawMap(ctx, map, ox, oy, s) {
    for (var y = 0; y < map.length; y++) {
      var row = map[y];
      for (var x = 0; x < row.length; x++) {
        var c = row.charAt(x);
        if (c === "." || !PAL[c]) { continue; }
        ctx.fillStyle = PAL[c];
        ctx.fillRect((ox + x) * s, (oy + y) * s, s, s);
      }
    }
  }

  // ------------------------------------------------------------ icons
  var CLOUD_HI = [
    ".....cccc...", "....cCCCCc..", "..ccCCCCCCc.", ".cCCCCCCCCCc", "cCCCCCCCCCCc", ".cccccccccc."
  ];
  var ICONS = {
    sun: [
      ".....oo.....", ".o...oo...o.", "..o......o..", "....oooo....",
      "...oYYYYo...", "oo.oYYYYo.oo", "oo.oYYYYo.oo", "...oYYYYo...",
      "....oooo....", "..o......o..", ".o...oo...o.", ".....oo....."
    ],
    moon: [
      "............", "....mmmm....", "...mMMm.....", "..mMm.......",
      "..mMm.......", "..mMm.......", "..mMm.......", "..mMMm...mm.",
      "...mMMMmmm..", "....mmmmm...", "............", "............"
    ],
    partly: [
      "...o........", ".o...o......", "...ooo......", "o.oYYYo.....",
      "...oYYcccc..", ".o..cCCCCCc.", "...cCCCCCCCc", "..cCCCCCCCCc",
      "..cCCCCCCCCc", "...cccccccc.", "............", "............"
    ],
    cloud: [
      "............", "............", ".....cccc...", "....cCCCCc..",
      "..ccCCCCCCc.", ".cCCCCCCCCCc", "cCCCCCCCCCCc", "cCCCCCCCCCCc",
      ".cccccccccc.", "............", "............", "............"
    ],
    fog: [
      "............", "............", "............", ".ffffffff...",
      "............", "...ffffffff.", "............", ".ffffffff...",
      "............", "...ffffffff.", "............", "............"
    ],
    rain: CLOUD_HI.concat([
      "............", "..d...d...d.", ".d...d...d..", "............", "...d...d....", "..d...d....."
    ]),
    snow: CLOUD_HI.concat([
      ".n....n.....", "nnn..nnn....", ".n....n..n..", "........nnn.", ".........n..", "............"
    ]),
    storm: CLOUD_HI.concat([
      ".....zz.....", "....zz......", "...zzzz.....", ".....zz.....", "....zz......", "....z......."
    ])
  };
  var iconCache = {};
  function icon(name, scale) {
    var key = name + scale;
    if (!iconCache[key]) {
      var cv = document.createElement("canvas");
      cv.width = cv.height = 12 * scale;
      drawMap(cv.getContext("2d"), ICONS[name] || ICONS.cloud, 0, 0, scale);
      iconCache[key] = cv.toDataURL();
    }
    return '<img class="px" src="' + iconCache[key] + '" width="' + 12 * scale + '" height="' + 12 * scale + '" alt="">';
  }

  // ------------------------------------------------------------ buddy
  // 12x20 body; placed at (BX, BY) on a 30x30 stage.
  var BODY = [
    "..11111111..",
    ".1hhhhhhhh1.",
    "1hhhhhhhhhh1",
    "1hhkkkkkkhh1",
    "1hkkkkkkkkh1",
    "1hk1kkkk1kh1",
    "1hk1kkkk1kh1",
    "1hkkkkkkkkh1",
    ".1kkk11kkk1.",
    "..11111111..",
    "...1ssss1...",
    "..1ssssss1..",
    ".1ssssssss1.",
    "1k1ssssss1k1",
    "...111111...",
    "...1pppp1...",
    "...1p11p1...",
    "...1p11p1...",
    "..11111111..",
    "............"
  ];
  var W = 30, H = 30, BX = 9, BY = 9;

  function px(ctx, s, x, y, c) { ctx.fillStyle = PAL[c]; ctx.fillRect(x * s, y * s, s, s); }
  function hline(ctx, s, x0, x1, y, c) { for (var x = x0; x <= x1; x++) { px(ctx, s, x, y, c); } }
  function vline(ctx, s, x, y0, y1, c) { for (var y = y0; y <= y1; y++) { px(ctx, s, x, y, c); } }

  // umbrella over the buddy; striped=true makes it a sun parasol
  function umbrella(ctx, s, by, striped) {
    var cx = 15, top = by - 8, half = [3, 7, 9, 11, 12, 12];
    for (var r = 0; r < half.length; r++) {
      var y = top + r, h = half[r];
      for (var x = cx - h; x <= cx + h; x++) {
        var edge = (x === cx - h || x === cx + h || r === 0);
        var c = edge ? "1" : striped ? (Math.floor((x - cx + 12) / 3) % 2 ? "4" : "q") : (r === half.length - 1 ? "U" : "u");
        px(ctx, s, x, y, c);
      }
    }
    for (var x2 = cx - 12; x2 <= cx + 12; x2++) {           // scalloped rim
      if ((x2 - cx) % 4 !== 0) { px(ctx, s, x2, top + half.length, "1"); }
    }
    px(ctx, s, cx, top - 1, "1");                            // tip
    vline(ctx, s, BX + 12, top + half.length, by + 14, "1"); // shaft beside the head
    px(ctx, s, BX + 11, by + 13, "1");                       // grip
    px(ctx, s, BX + 11, by + 14, "1");                       // hook
  }
  function canopy(xs) { return xs >= 3 && xs <= 27; }

  function coat(ctx, s, by, scarf) {
    for (var r = 10; r <= 13; r++) {
      var row = BODY[r];
      for (var x = 0; x < row.length; x++) {
        if (row.charAt(x) === "s") { px(ctx, s, BX + x, by + r, x === 5 || x === 6 ? "J" : "j"); }
      }
    }
    if (scarf) {
      hline(ctx, s, BX + 2, BX + 9, by + 10, "x");
      px(ctx, s, BX + 1, by + 10, "1"); px(ctx, s, BX + 10, by + 10, "1");
      vline(ctx, s, BX + 3, by + 11, by + 13, "x");
    }
  }
  function beanie(ctx, s, by) {
    hline(ctx, s, BX + 1, BX + 10, by + 0, "1");
    for (var r = 1; r <= 2; r++) {
      hline(ctx, s, BX + 1, BX + 10, by + r, r === 2 ? "4" : "b");
      px(ctx, s, BX, by + r, "1"); px(ctx, s, BX + 11, by + r, "1");
    }
    hline(ctx, s, BX + 5, BX + 6, by - 1, "4"); px(ctx, s, BX + 4, by - 1, "1"); px(ctx, s, BX + 7, by - 1, "1");
    hline(ctx, s, BX + 5, BX + 6, by - 2, "1");
  }
  function shades(ctx, s, by) {
    hline(ctx, s, BX + 2, BX + 9, by + 5, "1");
    hline(ctx, s, BX + 2, BX + 4, by + 6, "1"); hline(ctx, s, BX + 7, BX + 9, by + 6, "1");
    px(ctx, s, BX + 3, by + 5, "4");
  }
  function closedEyes(ctx, s, by) {
    px(ctx, s, BX + 3, by + 5, "k"); px(ctx, s, BX + 8, by + 5, "k");
    hline(ctx, s, BX + 2, BX + 3, by + 6, "1"); hline(ctx, s, BX + 8, BX + 9, by + 6, "1");
  }
  function scaredMouth(ctx, s, by) {
    hline(ctx, s, BX + 5, BX + 6, by + 8, "1"); px(ctx, s, BX + 5, by + 7, "1"); px(ctx, s, BX + 6, by + 7, "1");
  }
  function sweat(ctx, s, by, f) {
    var y = by + 3 + (f % 4 < 2 ? 0 : 1);
    px(ctx, s, BX + 12, y, "1"); px(ctx, s, BX + 12, y + 1, "w"); px(ctx, s, BX + 13, y + 1, "1"); px(ctx, s, BX + 11, y + 1, "1"); px(ctx, s, BX + 12, y + 2, "1");
  }

  // tiny 3x5 letters for "Zzz" and "!"
  var GLYPH = { z: ["111", "..1", ".1.", "1..", "111"], "!": [".1.", ".1.", ".1.", "...", ".1."] };
  function glyph(ctx, s, ch, x, y, c) {
    var g = GLYPH[ch];
    for (var r = 0; r < 5; r++) { for (var k = 0; k < 3; k++) { if (g[r].charAt(k) === "1") { px(ctx, s, x + k, y + r, c || "1"); } } }
  }

  // ------------------------------------------------------------ scene state
  var cv, ctx, S, look = {}, frame = 0, drops = [], timer = null;

  function makeDrops(kind) {
    drops = [];
    var n = kind === "snow" ? 14 : kind === "rain" ? 22 : 0;
    for (var i = 0; i < n; i++) { drops.push({ x: Math.floor(Math.random() * W), y: Math.floor(Math.random() * H) }); }
  }

  function draw() {
    frame++;
    var bob = Math.floor(frame / 4) % 2;
    var by = BY + bob;
    var blink = !look.sleep && !look.shades && (frame % 40) >= 38;
    var flash = look.storm && (frame % 60) < 2;

    ctx.fillStyle = flash ? "#ffffff" : (look.sky || "#7ab8ff");
    ctx.fillRect(0, 0, W * S, H * S);

    hline(ctx, S, 0, W - 1, H - 2, "g");
    hline(ctx, S, 0, W - 1, H - 1, "G");
    for (var gx = 1; gx < W; gx += 4) { px(ctx, S, gx, H - 3, "g"); }

    if (look.night) {                                  // a few stars
      var stars = [[3, 14], [7, 18], [24, 16], [27, 6], [21, 3]];
      for (var st = 0; st < stars.length; st++) { if ((frame + st * 7) % 30 > 3) { px(ctx, S, stars[st][0], stars[st][1], "4"); } }
    }
    if (look.sun && !look.umbrella) { drawMap(ctx, ICONS.sun, 1, 1, S); }
    if (look.moon) { drawMap(ctx, ICONS.moon, 1, 1, S); }
    if (look.cloud && !look.umbrella) { drawMap(ctx, ICONS.cloud, 17, -1, S); }
    if (look.fog) {
      for (var fy = 4; fy < H - 3; fy += 5) {
        var off = (frame + fy * 3) % 8;
        hline(ctx, S, off, off + 10, fy, "f"); hline(ctx, S, off + 14, off + 24, fy + 2, "f");
      }
    }

    drawMap(ctx, BODY, BX, by, S);
    if (look.coat) { coat(ctx, S, by, look.scarf); }
    if (look.beanie) { beanie(ctx, S, by); }
    if (look.shades) { shades(ctx, S, by); }
    if (look.sleep || blink) { closedEyes(ctx, S, by); }
    if (look.storm) { scaredMouth(ctx, S, by); }
    if (look.hot) { sweat(ctx, S, by, frame); }
    if (look.umbrella) { umbrella(ctx, S, by, look.parasol); }

    if (look.storm && (frame % 60) < 6) {
      drawMap(ctx, ["..zz", ".zz.", "zzzz", ".zz.", "zz..", "z..."], 1, 2, S);
      glyph(ctx, S, "!", 25, 10 + bob, "4");
    }
    if (look.sleep) {
      var zf = Math.floor(frame / 6) % 3;
      for (var z = 0; z <= zf; z++) { glyph(ctx, S, "z", 22 + z * 2, 9 - z * 3, "4"); }
    }
    if (look.wind) {
      for (var wy = 6; wy < H - 4; wy += 7) {
        var wx = (frame * 2 + wy * 5) % (W + 8) - 8;
        hline(ctx, S, wx, wx + 5, wy, "4");
      }
    }
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      if (look.drops === "rain") { d.y += 2; d.x -= (i % 3 === 0 ? 1 : 0); }
      else { d.y += (frame + i) % 2; d.x += ((frame + i) % 6 === 0 ? 1 : (frame + i) % 6 === 3 ? -1 : 0); }
      if (d.y >= H - 2) { d.y = 0; d.x = Math.floor(Math.random() * W); }
      if (d.x < 0) { d.x = W - 1; } if (d.x >= W) { d.x = 0; }
      if (look.umbrella && canopy(d.x) && d.y > by - 3) { continue; }   // dry under the umbrella
      if (look.drops === "rain") { px(ctx, S, d.x, d.y, "d"); px(ctx, S, d.x, d.y + 1, "d"); }
      else { px(ctx, S, d.x, d.y, "n"); if (i % 2) { px(ctx, S, d.x + 1, d.y, "n"); } }
    }
  }

  // ------------------------------------------------------------ public
  // Decide the outfit, props, sky and line of dialogue from current conditions.
  function setWeather(w) {
    var code = w.code, t = w.temp, day = w.isDay !== 0;
    var storm = code >= 95, snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
    var rain = !storm && !snow && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82));
    var fog = code === 45 || code === 48, clear = code <= 1, partly = code === 2;
    var cold = t < 50, cool = t >= 50 && t < 65, hot = t >= 85;
    var windy = w.gust >= 25 || w.wind >= 18;
    var T = Math.round(t) + "°";

    var sky = !day ? "#1a2a6a" : storm ? "#3a4258" : rain || snow ? "#6a7a98" : fog ? "#a8b2c0" : code === 3 ? "#8fa4c4" : "#7ab8ff";
    look = {
      sky: sky, night: !day,
      umbrella: rain || storm || (day && clear && t >= 80),
      parasol: !rain && !storm,
      coat: cold || cool || snow, scarf: cold || snow, beanie: cold || snow,
      shades: day && (clear || partly) && !rain && !storm,
      sleep: !day && !storm && !rain, storm: storm, hot: hot && !rain && !storm,
      sun: day && (clear || partly), moon: !day && (clear || partly || code === 3), cloud: code === 3 || partly,
      fog: fog, wind: windy, drops: storm || rain ? "rain" : snow ? "snow" : ""
    };
    makeDrops(look.drops);

    var say;
    if (storm) { say = "Thunder!! I'm staying right here under my umbrella."; }
    else if (snow) { say = "Snow?! Bundled up in my warmest coat. " + T + " out!"; }
    else if (rain && code >= 63 && code !== 80) { say = "It's pouring! Good thing I packed my umbrella."; }
    else if (rain) { say = "A little rain today. Umbrella's out just in case."; }
    else if (fog) { say = "So foggy... I can barely see the road ahead."; }
    else if (!day) { say = cold ? "Zzz... chilly night, " + T + ". Extra blankets." : "Zzz... " + T + " and quiet. Sleep well!"; }
    else if (windy) { say = "Whoa, it's windy! Hold on to your hat."; }
    else if (cold) { say = "Brr! Only " + T + ". Coat, scarf and beanie today."; }
    else if (cool) { say = "A little chilly at " + T + ". Jacket weather!"; }
    else if (hot && clear) { say = "Whew, " + T + "! Staying in the shade with my parasol."; }
    else if (hot) { say = "Hot one today, " + T + ". Drink some water!"; }
    else if (clear) { say = "Beautiful day! " + T + " and sunny. Shades on."; }
    else if (partly) { say = "Some sun, some clouds. " + T + " feels just right."; }
    else { say = "Cloudy skies, " + T + ". Good day for a quest indoors."; }
    return say;
  }

  function mount(canvas, scale) {
    cv = canvas; S = scale; ctx = cv.getContext("2d");
    cv.width = W * S; cv.height = H * S;
    if (!timer) { timer = setInterval(draw, 125); }
    draw();
  }

  return { icon: icon, mount: mount, setWeather: setWeather, palette: PAL };
})();
