/* Cornice Orologio per iPad: orologi e icone meteo disegnati su canvas.
   Solo funzioni conosciute da Safari 12 (iPad Air 1). Le misure sono in pixel reali dello schermo. */
(function () {
  'use strict';
  var G = window.G = {};
  var FONT = '-apple-system, "Helvetica Neue", Roboto, Arial, sans-serif';
  var PI2 = Math.PI * 2;

  G.dpr = function () { return Math.min(2, window.devicePixelRatio || 1); };
  G.font = function (ctx, size, weight) { ctx.font = (weight || 400) + ' ' + size + 'px ' + FONT; };

  // Il testo centrato in verticale: le cifre sono alte circa 0,71 del corpo
  G.center = function (ctx, s, x, y, size, weight, color) {
    G.font(ctx, size, weight);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(s, x, y + size * 0.355);
  };
  G.text = function (ctx, s, x, y, size, weight, color, align, max) {
    G.font(ctx, size, weight);
    if (max) {
      var w = ctx.measureText(s).width;
      if (w > max) { size = size * max / w; G.font(ctx, size, weight); }
    }
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
    return size;
  };
  G.rr = function (ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  function lin(ctx, x0, y0, x1, y1, a, b) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a); g.addColorStop(1, b);
    return g;
  }
  function rad(ctx, x, y, r, stops) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function circle(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, PI2); ctx.fillStyle = fill; ctx.fill();
  }
  function layer(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(w); c.height = Math.ceil(h);
    return c;
  }

  // ---------------- icone meteo ----------------

  function kind(code) {
    if (code === 0) return 'clear';
    if (code === 1) return 'mostly';
    if (code === 2) return 'partly';
    if (code === 3) return 'cloudy';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'storm';
    return 'cloudy';
  }

  function sun(c, x, y, r) {
    circle(c, x, y, r * 2.5, rad(c, x, y, r * 2.5, [[0, 'rgba(255,182,39,0.44)'], [0.45, 'rgba(255,182,39,0.15)'], [1, 'rgba(255,182,39,0)']]));
    c.strokeStyle = '#FFC23A'; c.lineCap = 'round'; c.lineWidth = r * 0.17;
    c.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, co = Math.cos(a), si = Math.sin(a);
      c.moveTo(x + co * r * 1.38, y + si * r * 1.38);
      c.lineTo(x + co * r * 1.78, y + si * r * 1.78);
    }
    c.stroke();
    circle(c, x, y, r, rad(c, x - r * 0.35, y - r * 0.35, r * 1.4, [[0, '#FFF0A0'], [0.45, '#FFC93C'], [1, '#FFA000']]));
  }

  function moon(c, x, y, r) {
    circle(c, x - r * 0.2, y + r * 0.1, r * 2, rad(c, x - r * 0.2, y + r * 0.1, r * 2, [[0, 'rgba(255,240,176,0.28)'], [0.45, 'rgba(255,240,176,0.09)'], [1, 'rgba(255,240,176,0)']]));
    var t = layer(r * 2 + 4, r * 2 + 4), g = t.getContext('2d'), m = r + 2;
    circle(g, m, m, r, lin(g, 2, 2, r * 2, r * 2, '#FFF4C8', '#E8C766'));
    g.globalCompositeOperation = 'destination-out';
    circle(g, m + r * 0.62, m - r * 0.42, r * 0.86, '#000');
    c.drawImage(t, x - m, y - m);
    t.width = 0;
  }

  function cloudShape(g, x, y, w, h, grow, fill) {
    var top = y + h * 0.48, hh = y + h - top;
    g.fillStyle = fill;
    G.rr(g, x - grow, top - grow, w + grow * 2, hh + grow * 2, hh / 2 + grow); g.fill();
    [[0.30, 0.56, 0.30], [0.58, 0.42, 0.42], [0.80, 0.66, 0.24]].forEach(function (b) {
      g.beginPath(); g.arc(x + w * b[0], y + h * b[1], h * b[2] + grow, 0, PI2); g.fill();
    });
  }
  function cloudFill(c, x, y, w, a, b) {
    var h = w / 1.6, m = 4, t = layer(w + m * 2, h + m * 2), g = t.getContext('2d');
    cloudShape(g, m, m, w, h, 0, '#fff');
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = lin(g, 0, m, 0, m + h, a, b);
    g.fillRect(0, 0, t.width, t.height);
    c.drawImage(t, x - m, y - m);
    t.width = 0;
  }
  function cloud(c, x, y, w, dark) {
    cloudFill(c, x, y, w, dark ? 'rgba(185,194,207,0.88)' : 'rgba(255,255,255,0.93)', dark ? 'rgba(125,135,150,0.72)' : 'rgba(201,210,223,0.77)');
    // bordo chiaro
    var h = w / 1.6, lw = Math.max(1, w * 0.018), m = 6, t = layer(w + m * 2, h + m * 2), g = t.getContext('2d');
    cloudShape(g, m, m, w, h, lw / 2, dark ? '#B9C2CF' : '#fff');
    g.globalCompositeOperation = 'destination-out';
    cloudShape(g, m, m, w, h, -lw / 2, '#000');
    c.globalAlpha = dark ? 0.31 : 0.56;
    c.drawImage(t, x - m, y - m);
    c.globalAlpha = 1;
    t.width = 0;
  }
  function strokes(c, color, width, list) {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round';
    c.beginPath();
    list.forEach(function (l) { c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); });
    c.stroke();
  }
  function drops(c, x0, y0, u, n, len) {
    var sx = n === 3 ? 34 : 28, gap = n === 3 ? 16 : 15, l = [];
    for (var i = 0; i < n; i++) {
      var x = x0 + (sx + i * gap) * u, y = y0 + (70 + (i % 2) * 6) * u;
      l.push([x, y, x - len * 0.35 * u, y + len * u]);
    }
    strokes(c, '#5AAEFF', 5 * u, l);
  }

  G.icon = function (c, cx, cy, size, code, day) {
    var u = size / 100, x = cx - 50 * u, y = cy - 50 * u;
    switch (kind(code)) {
      case 'clear': if (day) sun(c, cx, cy, 24 * u); else moon(c, cx, cy, 32 * u); break;
      case 'mostly':
        if (day) sun(c, x + 42 * u, y + 40 * u, 22 * u); else moon(c, x + 42 * u, y + 40 * u, 26 * u);
        cloud(c, x + 44 * u, y + 56 * u, 50 * u); break;
      case 'partly':
        if (day) sun(c, x + 36 * u, y + 36 * u, 20 * u); else moon(c, x + 36 * u, y + 34 * u, 24 * u);
        cloud(c, x + 22 * u, y + 44 * u, 72 * u); break;
      case 'cloudy':
        cloudFill(c, x + 34 * u, y + 22 * u, 56 * u, 'rgba(169,179,193,0.69)', 'rgba(126,136,152,0.56)');
        cloud(c, x + 8 * u, y + 38 * u, 78 * u); break;
      case 'fog':
        cloud(c, x + 12 * u, y + 14 * u, 76 * u);
        strokes(c, '#B8C2CF', 5 * u, [[x + 18 * u, y + 70 * u, x + 82 * u, y + 70 * u], [x + 26 * u, y + 81 * u, x + 90 * u, y + 81 * u], [x + 12 * u, y + 92 * u, x + 70 * u, y + 92 * u]]);
        break;
      case 'drizzle': cloud(c, x + 11 * u, y + 12 * u, 78 * u); drops(c, x, y, u, 3, 9); break;
      case 'rain': cloud(c, x + 11 * u, y + 10 * u, 78 * u, true); drops(c, x, y, u, 4, 15); break;
      case 'snow':
        cloud(c, x + 11 * u, y + 10 * u, 78 * u);
        [[30, 74], [48, 80], [66, 74], [39, 90], [57, 92]].forEach(function (q) { circle(c, x + q[0] * u, y + q[1] * u, 4.2 * u, '#fff'); });
        break;
      case 'storm':
        cloud(c, x + 11 * u, y + 8 * u, 78 * u, true);
        circle(c, x + 51 * u, y + 77 * u, 26 * u, rad(c, x + 51 * u, y + 77 * u, 26 * u, [[0, 'rgba(255,213,74,0.5)'], [0.45, 'rgba(255,213,74,0.17)'], [1, 'rgba(255,213,74,0)']]));
        c.beginPath();
        [[52, 56], [38, 78], [50, 78], [43, 98], [64, 71], [52, 71], [60, 56]].forEach(function (q, i) {
          if (i) c.lineTo(x + q[0] * u, y + q[1] * u); else c.moveTo(x + q[0] * u, y + q[1] * u);
        });
        c.closePath(); c.fillStyle = '#FFD54A'; c.fill();
        break;
    }
  };

  G.mini = function (c, name, cx, cy, size) {
    var u = size / 100;
    if (name === 'wind') {
      c.strokeStyle = '#9FB6D3'; c.lineWidth = 8 * u; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx - 40 * u, cy - 18 * u); c.lineTo(cx + 18 * u, cy - 18 * u);
      c.bezierCurveTo(cx + 40 * u, cy - 18 * u, cx + 40 * u, cy - 46 * u, cx + 20 * u, cy - 44 * u);
      c.moveTo(cx - 40 * u, cy + 2 * u); c.lineTo(cx + 30 * u, cy + 2 * u);
      c.moveTo(cx - 40 * u, cy + 22 * u); c.lineTo(cx + 8 * u, cy + 22 * u);
      c.bezierCurveTo(cx + 30 * u, cy + 22 * u, cx + 30 * u, cy + 48 * u, cx + 10 * u, cy + 46 * u);
      c.stroke();
    } else if (name === 'drop') {
      c.beginPath();
      c.moveTo(cx, cy - 44 * u);
      c.bezierCurveTo(cx + 14 * u, cy - 20 * u, cx + 32 * u, cy, cx + 32 * u, cy + 16 * u);
      c.bezierCurveTo(cx + 32 * u, cy + 34 * u, cx + 18 * u, cy + 46 * u, cx, cy + 46 * u);
      c.bezierCurveTo(cx - 18 * u, cy + 46 * u, cx - 32 * u, cy + 34 * u, cx - 32 * u, cy + 16 * u);
      c.bezierCurveTo(cx - 32 * u, cy, cx - 14 * u, cy - 20 * u, cx, cy - 44 * u);
      c.fillStyle = lin(c, 0, cy - 44 * u, 0, cy + 46 * u, '#8CCBFF', '#2D8CFF'); c.fill();
    } else if (name === 'uv') sun(c, cx, cy, 24 * u);
    else if (name === 'rain') G.icon(c, cx, cy, size, 61, true);
    else {
      c.save();
      c.beginPath(); c.rect(cx - 60 * u, cy - 60 * u, 120 * u, 70 * u); c.clip();
      sun(c, cx, cy + 10 * u, 22 * u);
      c.restore();
      strokes(c, '#FFB74D', 6 * u, [[cx - 46 * u, cy + 18 * u, cx + 46 * u, cy + 18 * u]]);
    }
  };

  // ---------------- luna ----------------

  G.moonAge = function (ms) {
    var a = ((ms - 947182440000) / 86400000 / 29.530588853) % 1; // luna nuova del 6/1/2000 18:14 UTC
    return a < 0 ? a + 1 : a;
  };
  G.phaseName = function (a) {
    if (a < 0.03 || a > 0.97) return 'Luna nuova';
    if (a < 0.22) return 'Crescente';
    if (a < 0.28) return 'Primo quarto';
    if (a < 0.47) return 'Gibbosa crescente';
    if (a < 0.53) return 'Luna piena';
    if (a < 0.72) return 'Gibbosa calante';
    if (a < 0.78) return 'Ultimo quarto';
    return 'Calante';
  };
  function moonPhase(c, x, y, rr, now) {
    circle(c, x, y, rr, lin(c, 0, y - rr, 0, y + rr, '#0E1A3A', '#22396B'));
    [[-0.62, -0.35], [0.55, -0.55], [0.68, 0.30], [-0.45, 0.55], [0.15, -0.78], [-0.78, 0.12]].forEach(function (s) {
      circle(c, x + s[0] * rr, y + s[1] * rr, rr * 0.035, 'rgba(255,255,255,0.8)');
    });
    var phase = G.moonAge(now.getTime()), mr = rr * 0.56, k = Math.cos(PI2 * phase);
    circle(c, x, y, mr, '#2B3654');
    circle(c, x, y, mr * 1.6, rad(c, x, y, mr * 1.6, [[0, 'rgba(255,242,192,0.25)'], [1, 'rgba(255,242,192,0)']]));
    c.save();
    c.translate(x, y);
    if (phase >= 0.5) c.scale(-1, 1); // calante: luce a sinistra
    c.beginPath();
    c.arc(0, 0, mr, -Math.PI / 2, Math.PI / 2);
    c.ellipse(0, 0, Math.max(0.01, mr * Math.abs(k)), mr, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    c.closePath();
    c.fillStyle = lin(c, -mr, -mr, mr, mr, '#FFF6D6', '#E6CF8A');
    c.fill();
    c.restore();
    c.beginPath(); c.arc(x, y, rr, 0, PI2); c.strokeStyle = '#B89A5A'; c.lineWidth = rr * 0.09; c.stroke();
    G.center(c, G.phaseName(phase), x, y + rr * 1.32, rr * 0.30, 400, '#6E6E74');
  }

  // ---------------- quadranti ----------------

  G.NAMES = ['Digitale', 'Classico', 'Cronografo', 'Moderno', 'Quadrato', 'Notte'];
  G.NIGHT = 5;
  var DAYS = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'];

  function ticks(c, cx, cy, from, to, width, color, count, skip) {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'butt';
    c.beginPath();
    for (var i = 0; i < count; i++) {
      if (skip && i % skip === 0) continue;
      var a = i * PI2 / count, s = Math.sin(a), o = Math.cos(a);
      c.moveTo(cx + s * from, cy - o * from); c.lineTo(cx + s * to, cy - o * to);
    }
    c.stroke();
  }
  function numerals(c, cx, cy, radius, size, color, weight, quarters) {
    for (var i = 1; i <= 12; i++) {
      if (quarters && i % 3) continue;
      var a = i * Math.PI / 6;
      G.center(c, String(i), cx + Math.sin(a) * radius, cy - Math.cos(a) * radius, size, weight, color);
    }
  }
  function dateWindow(c, x, y, r, day, bg, fg, border) {
    var hw = r * 0.095, hh = r * 0.068;
    if (bg) {
      G.rr(c, x - hw, y - hh, hw * 2, hh * 2, hh * 0.25);
      c.fillStyle = bg; c.fill();
      c.fillStyle = lin(c, 0, y - hh, 0, y - hh * 0.4, 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0)'); c.fill();
    }
    G.rr(c, x - hw, y - hh, hw * 2, hh * 2, hh * 0.25);
    c.strokeStyle = border; c.lineWidth = Math.max(1, r * 0.008); c.stroke();
    G.center(c, String(day), x, y, hh * 1.35, 700, fg);
  }
  function subDial(c, x, y, sr, div, labels, r) {
    circle(c, x, y, sr, rad(c, x, y, sr, [[0, '#161B22'], [1, '#0A0D11']]));
    c.beginPath(); c.arc(x, y, sr, 0, PI2); c.strokeStyle = '#4A525E'; c.lineWidth = r * 0.008; c.stroke();
    ticks(c, x, y, sr * 0.87, sr * 0.95, r * 0.004, '#6F7884', div);
    ticks(c, x, y, sr * 0.80, sr * 0.95, r * 0.008, '#D8DDE4', div === 12 ? 4 : div / 5);
    for (var i = 0; i < 3; i++) {
      var a = i * PI2 / 3;
      G.center(c, labels[i], x + Math.sin(a) * sr * 0.58, y - Math.cos(a) * sr * 0.58, sr * 0.22, 400, '#C9CED6');
    }
  }
  function chronoDial(c, cx, cy, r) {
    circle(c, cx, cy, r, lin(c, 0, cy - r, 0, cy + r, '#8A919B', '#2A2E34'));
    circle(c, cx, cy, r * 0.955, '#0F1217');
    [500, 400, 300, 250, 200, 150, 120, 100, 90, 80, 70, 60].forEach(function (v) {
      c.save();
      c.translate(cx, cy); c.rotate(3600 / v * 6 * Math.PI / 180);
      G.text(c, String(v), 0, -r * 0.885, r * 0.05, 400, '#C9CED6', 'center');
      c.strokeStyle = '#C9CED6'; c.lineWidth = r * 0.006;
      c.beginPath(); c.moveTo(0, -r * 0.935); c.lineTo(0, -r * 0.955); c.stroke();
      c.restore();
    });
    circle(c, cx, cy, r * 0.84, rad(c, cx, cy - r * 0.25, r * 0.9, [[0, '#242B36'], [1, '#0D1015']]));
    ticks(c, cx, cy, r * 0.79, r * 0.83, r * 0.006, '#7A8492', 60);
    ticks(c, cx, cy, r * 0.77, r * 0.83, r * 0.012, '#E4E8EE', 12);
    for (var i = 0; i < 12; i++) {
      if (i === 3 || i === 6 || i === 9) continue;
      c.save();
      c.translate(cx, cy); c.rotate(i * Math.PI / 6);
      c.strokeStyle = lin(c, 0, -r * 0.60, 0, -r * 0.74, '#FFFFFF', '#9AA3AE');
      c.lineCap = 'butt'; c.lineWidth = i ? r * 0.036 : r * 0.028;
      c.beginPath();
      if (i) { c.moveTo(0, -r * 0.62); c.lineTo(0, -r * 0.74); }
      else {
        c.moveTo(-r * 0.025, -r * 0.60); c.lineTo(-r * 0.025, -r * 0.74);
        c.moveTo(r * 0.025, -r * 0.60); c.lineTo(r * 0.025, -r * 0.74);
      }
      c.stroke();
      c.restore();
    }
    subDial(c, cx - 0.42 * r, cy, r * 0.19, 60, ['60', '20', '40'], r);
    subDial(c, cx + 0.42 * r, cy, r * 0.19, 30, ['30', '10', '20'], r);
    subDial(c, cx, cy + 0.42 * r, r * 0.19, 12, ['12', '4', '8'], r);
    G.text(c, 'CRONOGRAFO', cx, cy - r * 0.30, r * 0.055, 400, '#8D96A3', 'center');
  }

  function drawDial(c, style, cx, cy, r, now) {
    var day = now.getDate();
    if (style === 1) {
      circle(c, cx, cy, r, lin(c, 0, cy - r, 0, cy + r, '#4A4E56', '#121317'));
      circle(c, cx, cy, r * 0.93, rad(c, cx, cy - r * 0.2, r, [[0, '#FFFFFF'], [1, '#E2E4E8']]));
      ticks(c, cx, cy, r * 0.86, r * 0.90, r * 0.008, '#9A9A9A', 60);
      ticks(c, cx, cy, r * 0.84, r * 0.90, r * 0.016, '#333333', 12);
      numerals(c, cx, cy, r * 0.72, r * 0.17, '#151515', 400);
      moonPhase(c, cx, cy + r * 0.36, r * 0.15, now);
      dateWindow(c, cx + r * 0.47, cy, r, day, '#FFFFFF', '#151515', '#B5B8BE');
    } else if (style === 2) {
      chronoDial(c, cx, cy, r);
      dateWindow(c, cx + 0.44 * r, cy + 0.44 * r, r, day, '#F2F2F2', '#111111', '#5A626E');
    } else if (style === 3) {
      circle(c, cx, cy, r, '#2C2C2F');
      circle(c, cx, cy, r * 0.965, '#151517');
      ticks(c, cx, cy, r * 0.88, r * 0.93, r * 0.008, '#5A5A5F', 60);
      ticks(c, cx, cy, r * 0.86, r * 0.93, r * 0.016, '#B5B5BA', 12);
      numerals(c, cx, cy, r * 0.71, r * 0.20, '#FFFFFF', 700);
      dateWindow(c, cx + r * 0.46, cy, r, day, '#2A2A2D', '#FF9F0A', '#3C3C40');
    } else if (style === 4) {
      var s = r * 0.97;
      G.rr(c, cx - s, cy - s, s * 2, s * 2, s * 0.46);
      c.fillStyle = lin(c, 0, cy - s, 0, cy + s, '#FFFFFF', '#DCE0E6'); c.fill();
      ticks(c, cx, cy, r * 0.80, r * 0.84, r * 0.007, '#B0B4BA', 60);
      ticks(c, cx, cy, r * 0.77, r * 0.84, r * 0.015, '#5E626A', 12, 3);
      numerals(c, cx, cy, r * 0.60, r * 0.30, '#1A1A1A', 400, true);
      dateWindow(c, cx, cy + r * 0.34, r, day, '#FFFFFF', '#FF9500', '#C8CCD2');
    } else if (style === 5) {
      for (var i = 0; i < 12; i++) {
        var a = i * Math.PI / 6;
        circle(c, cx + Math.sin(a) * r * 0.86, cy - Math.cos(a) * r * 0.86, i % 3 ? r * 0.022 : r * 0.035, '#4A4A4A');
      }
      dateWindow(c, cx + r * 0.50, cy, r, day, null, '#6A6A6A', '#333333');
    }
  }

  function hand(c, cx, cy, deg, from, to, width, color, shadow, r) {
    var a = deg * Math.PI / 180, s = Math.sin(a), o = Math.cos(a);
    c.lineCap = 'round'; c.lineWidth = width;
    if (shadow) {
      var dx = r * 0.010, dy = r * 0.018;
      c.strokeStyle = 'rgba(0,0,0,0.19)';
      c.beginPath(); c.moveTo(cx + s * from + dx, cy - o * from + dy); c.lineTo(cx + s * to + dx, cy - o * to + dy); c.stroke();
    }
    c.strokeStyle = color;
    c.beginPath(); c.moveTo(cx + s * from, cy - o * from); c.lineTo(cx + s * to, cy - o * to); c.stroke();
  }
  function modern(c, cx, cy, deg, len, width, color, shadow, r) {
    hand(c, cx, cy, deg, 0, len * 0.22, width * 0.38, color, false, r);
    hand(c, cx, cy, deg, len * 0.22, len, width, color, shadow, r);
  }
  function sword(c, cx, cy, deg, len, w, r) {
    function path() {
      c.beginPath();
      c.moveTo(0, len * 0.12); c.lineTo(-w / 2, -len * 0.10); c.lineTo(-w * 0.35, -len * 0.86); c.lineTo(0, -len);
      c.lineTo(w * 0.35, -len * 0.86); c.lineTo(w / 2, -len * 0.10); c.closePath();
    }
    c.save();
    c.translate(cx + r * 0.012, cy + r * 0.02); c.rotate(deg * Math.PI / 180);
    path(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fill();
    c.restore();
    c.save();
    c.translate(cx, cy); c.rotate(deg * Math.PI / 180);
    path(); c.fillStyle = '#E6EAF0'; c.fill();
    c.fillStyle = '#BFE8D2'; c.fillRect(-w * 0.16, -len * 0.80, w * 0.32, len * 0.62);
    c.restore();
  }
  function sub(c, x, y, deg, len, r) {
    hand(c, x, y, deg, -len * 0.2, len, r * 0.012, '#E8ECF2', false, r);
    circle(c, x, y, r * 0.022, '#E8ECF2');
  }

  function drawHands(c, style, cx, cy, r, now) {
    var sec = now.getSeconds() + now.getMilliseconds() / 1000, min = now.getMinutes() + sec / 60, hour = now.getHours() % 12 + min / 60;
    var hA = hour * 30, mA = min * 6, sA = sec * 6;
    if (style === 1) {
      hand(c, cx, cy, hA, -0.08 * r, 0.48 * r, 0.055 * r, '#141414', true, r);
      hand(c, cx, cy, mA, -0.10 * r, 0.74 * r, 0.040 * r, '#141414', true, r);
      hand(c, cx, cy, sA, -0.20 * r, 0.82 * r, 0.014 * r, '#E53935', true, r);
      circle(c, cx, cy, 0.045 * r, '#141414'); circle(c, cx, cy, 0.026 * r, '#E53935');
    } else if (style === 2) {
      sub(c, cx - 0.42 * r, cy, sA, 0.15 * r, r);
      sub(c, cx + 0.42 * r, cy, (now.getMinutes() % 30 + sec / 60) * 12, 0.15 * r, r);
      sub(c, cx, cy + 0.42 * r, hA, 0.15 * r, r);
      sword(c, cx, cy, hA, 0.50 * r, 0.075 * r, r);
      sword(c, cx, cy, mA, 0.78 * r, 0.055 * r, r);
      hand(c, cx, cy, sA, -0.22 * r, 0.86 * r, 0.012 * r, '#FF5A36', true, r);
      circle(c, cx, cy, 0.04 * r, '#FF5A36'); circle(c, cx, cy, 0.016 * r, '#1A1F27');
    } else if (style === 3) {
      modern(c, cx, cy, hA, 0.50 * r, 0.060 * r, '#FFFFFF', false, r);
      modern(c, cx, cy, mA, 0.80 * r, 0.044 * r, '#FFFFFF', false, r);
      hand(c, cx, cy, sA, -0.18 * r, 0.88 * r, 0.012 * r, '#FF9F0A', false, r);
      circle(c, cx, cy, 0.032 * r, '#FF9F0A'); circle(c, cx, cy, 0.012 * r, '#000');
    } else if (style === 4) {
      modern(c, cx, cy, hA, 0.46 * r, 0.062 * r, '#151515', true, r);
      modern(c, cx, cy, mA, 0.72 * r, 0.046 * r, '#151515', true, r);
      hand(c, cx, cy, sA, -0.16 * r, 0.80 * r, 0.012 * r, '#FF9500', true, r);
      circle(c, cx, cy, 0.032 * r, '#FF9500'); circle(c, cx, cy, 0.012 * r, '#FFF');
    } else {
      hand(c, cx, cy, hA, -0.06 * r, 0.50 * r, 0.050 * r, '#8A8A8A', false, r);
      hand(c, cx, cy, mA, -0.08 * r, 0.78 * r, 0.034 * r, '#8A8A8A', false, r);
      hand(c, cx, cy, now.getSeconds() * 6, -0.14 * r, 0.82 * r, 0.010 * r, '#8C2B2B', false, r);
      circle(c, cx, cy, 0.03 * r, '#8A8A8A');
    }
  }

  function two(n) { return (n < 10 ? '0' : '') + n; }
  G.two = two;

  /** Orologio dentro un contenitore: il quadrante si disegna una volta, le lancette a ogni fotogramma. */
  G.Clock = function (box, compact) {
    var dial = document.createElement('canvas'), hands = document.createElement('canvas');
    box.appendChild(dial); box.appendChild(hands);
    var style = 0, running = false, timer = null, key = '', W = 0, H = 0, self = this;

    function size() {
      var w = box.clientWidth, h = box.clientHeight, k = G.dpr();
      if (style) { w = h = Math.floor(Math.min(w, h) * (compact ? 0.88 : 0.92)); }
      W = Math.round(w * k); H = Math.round(h * k);
      [dial, hands].forEach(function (c) {
        c.width = W; c.height = H;
        c.style.width = w + 'px'; c.style.height = h + 'px';
        c.style.left = (box.clientWidth - w) / 2 + 'px'; c.style.top = (box.clientHeight - h) / 2 + 'px';
      });
      key = '';
    }
    function digital(c, now) {
      var hm = two(now.getHours()) + ':' + two(now.getMinutes()), s, cx = W / 2;
      G.font(c, 100, 700);
      var ratio = c.measureText('00:00').width / 100;
      if (compact) {
        s = Math.min(H * 0.32, W * 0.80 / ratio);
        var base = H * 0.50, step = Math.min(W * 0.85 / 7, s * 0.55), today = (now.getDay() + 6) % 7;
        G.text(c, hm, cx, base, s, 700, '#F3F4F6', 'center');
        G.text(c, G.longDate(now), cx, base + s * 0.36, s * 0.20, 300, '#A3A9B2', 'center', W * 0.92);
        for (var i = 0; i < 7; i++) G.text(c, DAYS[i], cx + (i - 3) * step, base + s * 0.78, s * 0.14, i === today ? 700 : 400, i === today ? '#F3F4F6' : '#4C525C', 'center');
        return;
      }
      s = Math.min(H * 0.36, W * 0.62 / ratio);
      G.font(c, s, 700); var tw = c.measureText(hm).width;
      G.font(c, s * 0.3, 700); var sw = c.measureText(':00').width;
      var x = (W - tw - sw) / 2, b = (H - s * 1.05) / 2 + s * 0.72;
      G.text(c, hm, x, b, s, 700, '#F3F4F6');
      G.text(c, ':' + two(now.getSeconds()), x + tw + s * 0.02, b, s * 0.3, 700, '#8E939C');
      G.text(c, G.longDate(now), cx, b + s * 0.33, s * 0.17, 300, '#A3A9B2', 'center', W * 0.92);
    }
    function frame() {
      timer = null;
      var now = G.now(), c = hands.getContext('2d');
      if (W && H) {
        c.clearRect(0, 0, W, H);
        if (!style) digital(c, now);
        else {
          var r = W / 2 * 0.985, k = style + '/' + now.toDateString() + '/' + Math.floor(now.getHours() / 6);
          if (k !== key) {
            var d = dial.getContext('2d');
            d.clearRect(0, 0, W, H);
            drawDial(d, style, W / 2, H / 2, r, now);
            key = k;
          }
          drawHands(c, style, W / 2, H / 2, r, now);
        }
      }
      if (running) timer = setTimeout(frame, style && style !== 5 ? 50 : 1005 - now.getMilliseconds());
    }
    function redraw() { if (timer) clearTimeout(timer); frame(); }
    self.resize = function () { size(); redraw(); };
    self.setStyle = function (s) {
      style = (s % G.NAMES.length + G.NAMES.length) % G.NAMES.length;
      self.resize();
    };
    self.getStyle = function () { return style; };
    self.run = function (on) { running = on; if (on) redraw(); else if (timer) { clearTimeout(timer); timer = null; } };
  };

  G.now = function () { return new Date(); };

  G.MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  G.WEEK = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
  G.longDate = function (d) { return G.WEEK[d.getDay()] + ', ' + d.getDate() + ' ' + G.MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
  G.hm = function (d) { return two(d.getHours()) + ':' + two(d.getMinutes()); };
})();
