/* Cornice Orologio per iPad: pagine, scorrimento, meteo, calendario, impostazioni. (Safari 12) */
(function () {
  'use strict';
  var App = window.App = { VERSION: '1.2' };
  var $ = App.$ = function (id) { return document.getElementById(id); };
  var CLOCK = 0, CW = 1, WEATHER = 2, CAL = 3, PHOTOS = 4, PAGES = 5;
  var DAY = 86400000;

  // ---------------- preferenze (restano sull'iPad) ----------------

  var store = {};
  try { store = JSON.parse(localStorage.getItem('cornice') || '{}') || {}; } catch (e) { store = {}; }
  App.get = function (k, def) { return store[k] === undefined ? def : store[k]; };
  App.set = function (k, v) {
    store[k] = v;
    try { localStorage.setItem('cornice', JSON.stringify(store)); } catch (e) { App.toast('Memoria piena: impostazione non salvata'); }
  };

  // ---------------- aiuti ----------------

  var el = App.el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  };
  App.btn = function (cls, text, fn) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  var toastTimer;
  App.toast = function (s, ms) {
    var t = $('toast');
    t.textContent = s;
    t.className = 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = ''; }, ms || 2600);
  };
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function dayKey(d) { return d.getFullYear() + '-' + G.two(d.getMonth() + 1) + '-' + G.two(d.getDate()); }
  App.isNight = function () {
    var from = App.get('nightFrom', 23), to = App.get('nightTo', 7), h = G.now().getHours();
    if (from === to) return false;
    return from < to ? h >= from && h < to : h >= from || h < to;
  };

  // ---------------- finestre ----------------

  /** Schermata sopra le pagine; restituisce { node, close }. */
  App.screen = function (cls, onClose) {
    var s = el('div', 'screen ' + (cls || '')), open = true;
    $('screens').appendChild(s);
    return {
      node: s,
      close: function () {
        if (!open) return;
        open = false;
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        s.parentNode.removeChild(s);
        window.scrollTo(0, 0); // la tastiera può lasciare la pagina spostata
        if (onClose) onClose();
      }
    };
  };
  App.dialog = function (title, onClose) {
    var sc = App.screen('', onClose), d = el('div', 'dlg'), body = el('div', 'body scroll'), foot = el('div', 'foot');
    d.appendChild(el('h2', '', title)); d.appendChild(body); d.appendChild(foot);
    sc.node.appendChild(d);
    var o = { body: body, close: sc.close };
    function line(label, node) {
      var l = el('div', 'line');
      l.appendChild(el('div', 'lab', label));
      if (node) l.appendChild(node);
      body.appendChild(l);
      return l;
    }
    function select(items, sel, cb, cls) {
      var s = el('select', cls);
      items.forEach(function (t, i) { var op = el('option', '', t); op.value = i; s.appendChild(op); });
      s.value = sel;
      s.addEventListener('change', function () { cb(parseInt(s.value, 10)); });
      return s;
    }
    o.line = line;
    o.choice = function (label, items, sel, cb) { line(label, select(items, sel, cb)); return o; };
    o.range = function (label, items, a, b, cbA, cbB) {
      var l = line(label, select(items, a, cbA, 'short'));
      var m = el('span', '', 'alle'); m.style.padding = '0 .8rem'; m.style.color = '#9AA0AA';
      l.appendChild(m); l.appendChild(select(items, b, cbB, 'short'));
      return o;
    };
    o.check = function (label, on, cb) {
      var s = el('div', 'sw' + (on ? ' on' : '')), l = line(label, s);
      l.style.cursor = 'pointer';
      l.addEventListener('click', function () { on = !on; s.className = 'sw' + (on ? ' on' : ''); cb(on); });
      return o;
    };
    o.button = function (label, text, cb) {
      var b = App.btn('val', text, function () { cb(b); });
      line(label, b);
      return o;
    };
    o.slider = function (label, value, min, onMove, onEnd) { line(label, App.slider(value, min, onMove, onEnd)); return o; };
    o.note = function (t) { body.appendChild(el('div', 'note', t)); return o; };
    o.foot = function (text, cb, main) { foot.appendChild(App.btn(main ? 'main' : '', text, cb)); return o; };
    return o;
  };
  /** Cursore da min a 100, a passi di 5. Fatto a mano: quello di Safari non riceve il trascinamento, bloccato in gestures(). */
  App.slider = function (value, min, onMove, onEnd) {
    var s = el('div', 'slider'), bar = el('div', 'bar'), fill = el('i'), knob = el('b'), num = el('span'), start = null, drag = false, touch = 0;
    bar.appendChild(fill); bar.appendChild(knob); s.appendChild(bar); s.appendChild(num);
    function draw() { fill.style.width = knob.style.left = (value - min) / (100 - min) * 100 + '%'; num.textContent = value + '%'; }
    function to(x) {
      var r = bar.getBoundingClientRect(), v = min + Math.max(0, Math.min(1, (x - r.left) / r.width)) * (100 - min);
      v = Math.round(v / 5) * 5;
      if (v !== value) { value = v; draw(); if (onMove) onMove(v); }
    }
    function end() { drag = false; start = null; if (onEnd) onEnd(value); }
    s.addEventListener('touchstart', function (e) { touch = Date.now(); drag = false; start = e.touches.length === 1 ? e.touches[0] : null; if (start) start = { x: start.clientX, y: start.clientY }; });
    s.addEventListener('touchmove', function (e) {
      if (!start) return;
      var t = e.touches[0], dx = Math.abs(t.clientX - start.x), dy = Math.abs(t.clientY - start.y);
      if (!drag) { if (dy > dx) { start = null; return; } drag = true; } // in verticale scorre la finestra
      if (e.cancelable) e.preventDefault();
      to(t.clientX);
    }, { passive: false });
    s.addEventListener('touchend', function (e) {
      touch = Date.now();
      if (!start) return;
      to(e.changedTouches[0].clientX);
      end();
    });
    s.addEventListener('touchcancel', function () { if (drag) end(); start = null; });
    s.addEventListener('mousedown', function (e) {
      if (e.button || Date.now() - touch < 1000) return;
      function move(m) { to(m.clientX); }
      function up() { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); end(); }
      e.preventDefault();
      to(e.clientX);
      window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    });
    draw();
    return s;
  };
  /** Safari non può cambiare la retroilluminazione: scurisco con un velo nero sopra a tutto. */
  App.dim = function (v) {
    var n = $('dim').style;
    n.display = v < 100 ? 'block' : 'none';
    n.opacity = 1 - v / 100;
  };
  App.brightness = function () { App.dim(App.get('brightness', 100)); };
  App.confirm = function (title, text, yes, cb) {
    var d = App.dialog(title);
    d.note(text).foot('Annulla', d.close).foot(yes, function () { d.close(); cb(); }, true);
  };
  function settings(title) {
    var d = App.dialog(title, Sveglie.quiet);
    d.body.parentNode.classList.add('set');
    d.slider('Luminosità', App.get('brightness', 100), 20, App.dim, function (v) { App.set('brightness', v); })
      .slider('Volume sveglie', Sveglie.volume(), 10, null, Sveglie.setVolume);
    d.done = function () {
      d.note('Cornice Orologio per iPad, versione ' + App.VERSION);
      d.foot('Fatto', d.close, true);
    };
    return d;
  }
  App.settings = settings;
  function hours() { var o = []; for (var i = 0; i < 24; i++) o.push(G.two(i) + ':00'); return o; }

  // ---------------- dimensioni ----------------

  var D = 1, W = 0, H = 0;
  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    D = Math.max(0.8, Math.min(W / (W > H ? 560 : 400), H / (W > H ? 400 : 560)));
    var root = document.documentElement, st = navigator.standalone && /iPad|iPhone|iPod/.test(navigator.userAgent) ? 20 : 0;
    root.style.fontSize = D * 10 + 'px';
    root.style.setProperty('--st', st + 'px');
    document.body.classList.toggle('portrait', H > W);
    moveTo(page, false);
    backdrop();
    clock0.resize(); clock1.resize();
    drawWeather();
    if (window.Foto) Foto.layout();
  }

  // ---------------- pagine e scorrimento ----------------

  var page = 0, track, dragged = false, g = null, wrap = 0, still = Date.now();
  function moveTo(p, anim, dx) {
    if (wrap) { clearTimeout(wrap); wrap = 0; $('p0').style.left = $('p0').style.zIndex = ''; }
    track.style.transition = anim ? 'transform ' + (anim === 'slow' ? '.6s' : '.28s') + ' ease-out' : 'none';
    track.style.transform = 'translate3d(' + (-p * W + (dx || 0)) + 'px,0,0)';
  }
  App.setPage = function (p, now) {
    page = Math.max(0, Math.min(PAGES - 1, p));
    still = Date.now();
    moveTo(page, !now);
    var ds = $('dots').children;
    for (var i = 0; i < ds.length; i++) ds[i].className = i === page ? 'on' : '';
    document.body.classList.toggle('onphoto', page === PHOTOS);
    $('gear').style.visibility = page === CAL ? 'hidden' : 'visible';
    App.set('page', page);
    clock0.run(page === CLOCK);
    clock1.run(page === CW);
    if (page === CAL) { selected = startOfDay(G.now()); month = null; calendar(); }
    Foto.active(page === PHOTOS);
  };

  var AUTO = [0, 10, 15, 30, 60, 120, 300, 600];
  /** Cambio pagina automatico: orologio, orologio e meteo, meteo, calendario e da capo. Le foto restano fuori. */
  function autoPage() {
    var sec = App.get('autoPage', 0);
    // fermo se è aperta una finestra o se siamo sulle foto
    if (!sec || page === PHOTOS || g || document.hidden || $('screens').children.length) { still = Date.now(); return; }
    if (Date.now() - still < sec * 1000) return;
    var from = page, next = (page + 1) % PHOTOS;
    App.setPage(next, true);
    // dal calendario si torna all'orologio nello stesso verso: per un attimo lo metto al posto delle foto
    if (!next) { $('p0').style.left = '80%'; $('p0').style.zIndex = 2; }
    track.style.transform = 'translate3d(' + -from * W + 'px,0,0)';
    track.getBoundingClientRect(); // parte da qui
    moveTo(from + 1, 'slow');
    if (!next) wrap = setTimeout(function () { moveTo(page, false); }, 700);
  }
  function autoChoice(d) {
    return d.choice('Cambia pagina ogni', AUTO.map(function (s) { return !s ? 'Mai' : s < 60 ? s + ' secondi' : s === 60 ? '1 minuto' : s / 60 + ' minuti'; }),
      Math.max(0, AUTO.indexOf(App.get('autoPage', 0))), function (i) { App.set('autoPage', AUTO[i]); });
  }

  function vertical(up, x, target) {
    if (page === CLOCK) { if (x < W / 2) changeBackground(up ? 1 : -1); else changeStyle(up ? 1 : -1); }
    else if (page === CW && $('clock1').contains(target)) {
      clock1.setStyle(clock1.getStyle() + (up ? 1 : -1));
      App.set('cardStyle', clock1.getStyle());
      App.toast(G.NAMES[clock1.getStyle()] + '  ·  scorri su/giù', 1600);
    } else if (page === CAL && $('month').contains(target)) shiftMonth(up ? 1 : -1);
  }
  function gStart(x, y, target) { g = { x: x, y: y, t: Date.now(), dx: 0, dy: 0, axis: '', target: target }; dragged = false; }
  function gMove(x, y) {
    if (!g) return;
    g.dx = x - g.x; g.dy = y - g.y;
    if (!g.axis && Math.max(Math.abs(g.dx), Math.abs(g.dy)) > 8) g.axis = Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y';
    if (g.axis) dragged = true;
    if (g.axis === 'x') {
      var edge = page === 0 && g.dx > 0 || page === PAGES - 1 && g.dx < 0;
      moveTo(page, false, edge ? g.dx / 4 : g.dx);
    }
  }
  function gEnd() {
    if (!g) return;
    var v = g, fast = Date.now() - v.t < 350;
    g = null;
    setTimeout(function () { dragged = false; }, 50);
    if (v.axis === 'x') {
      var far = Math.abs(v.dx) > W * 0.25 || fast && Math.abs(v.dx) > 40;
      if (far) App.setPage(page + (v.dx < 0 ? 1 : -1)); else moveTo(page, true);
    } else if (v.axis === 'y' && Math.abs(v.dy) > 45) vertical(v.dy < 0, v.x, v.target);
  }
  function canScroll(t) {
    while (t && t !== document) {
      if (t.classList && t.classList.contains('scroll')) return t.scrollHeight > t.clientHeight + 1;
      t = t.parentNode;
    }
    return false;
  }
  function gestures() {
    var p = $('pager');
    ['touchstart', 'touchmove', 'mousedown'].forEach(function (x) { document.addEventListener(x, function () { still = Date.now(); }, true); });
    p.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) gStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
      else if (g) { g = null; moveTo(page, true); }
    });
    // niente effetto elastico né ingrandimento: la pagina deve stare ferma come un'app
    document.addEventListener('touchmove', function (e) {
      if (g && e.touches.length === 1) gMove(e.touches[0].clientX, e.touches[0].clientY);
      var free = canScroll(e.target) && !(g && g.axis === 'x');
      if (!free && e.cancelable) e.preventDefault();
    }, { passive: false });
    p.addEventListener('touchend', gEnd);
    p.addEventListener('touchcancel', function () { if (g) { g = null; moveTo(page, true); } });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // mouse, per usarla anche dal computer
    var touch = 0;
    p.addEventListener('touchstart', function () { touch = Date.now(); });
    p.addEventListener('mousedown', function (e) { if (Date.now() - touch > 1000 && !e.button) gStart(e.clientX, e.clientY, e.target); });
    window.addEventListener('mousemove', function (e) { if (g && Date.now() - touch > 1000) gMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup', function () { if (Date.now() - touch > 1000) gEnd(); });
    // dopo un trascinamento il tocco non deve premere i bottoni
    p.addEventListener('click', function (e) { if (dragged) { dragged = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }

  // ---------------- pagina orologio ----------------

  var BG = [['Ambra', '154,100,36'], ['Blu notte', '36,86,160'], ['Viola', '106,58,168'], ['Verde bosco', '34,122,85'], ['Rosso', '160,48,48'], ['Grigio', '106,114,128'], ['Nessuno sfondo', '']];
  var clock0, clock1, dotsTimer, nightOverride = false;

  function backdrop() {
    var c = BG[App.get('background', 0)][1], n = $('backdrop').style;
    if (!c) { n.background = '#0C0E12'; return; }
    var r = Math.round(Math.max(W, H) * 0.78);
    n.background = 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,.25)),' +
      'radial-gradient(circle ' + Math.round(W * 0.45) + 'px at 5% 0, rgba(50,74,112,.13), rgba(50,74,112,0)),' +
      'radial-gradient(circle ' + r + 'px at 102% 92%, rgba(' + c + ',.72), rgba(' + c + ',.35) 38%, rgba(' + c + ',.08) 75%, rgba(' + c + ',0)),' +
      'linear-gradient(to left, rgba(' + c + ',.31), rgba(' + c + ',0) 65%), #0C0E12';
  }
  function showDots() {
    var b = $('dotsBg'), s = $('dotsSt');
    b.textContent = ''; s.textContent = '';
    BG.forEach(function (x, i) {
      var d = el('span', i === App.get('background', 0) ? 'on' : '');
      if (x[1]) d.style.background = 'rgb(' + x[1] + ')';
      b.appendChild(d);
    });
    G.NAMES.forEach(function (x, i) {
      var d = el('span', i === clock0.getStyle() ? 'on' : '');
      d.style.background = 'rgba(255,255,255,.4)';
      s.appendChild(d);
    });
    b.classList.add('show'); s.classList.add('show');
    clearTimeout(dotsTimer);
    dotsTimer = setTimeout(function () { b.classList.remove('show'); s.classList.remove('show'); }, 2500);
  }
  function changeBackground(delta) { setBackground((App.get('background', 0) + delta + BG.length) % BG.length); }
  function setBackground(i) { App.set('background', i); backdrop(); showDots(); App.toast(BG[i][0], 1600); }
  function changeStyle(delta) { setClock(clock0.getStyle() + delta); }
  function setClock(s) {
    clock0.setStyle(s);
    App.set('style', clock0.getStyle());
    if (App.isNight()) nightOverride = true; // scelto a mano di notte: non lo ricambio
    showDots();
    App.toast(G.NAMES[clock0.getStyle()], 1600);
  }
  function applyNight() {
    var night = App.isNight();
    if (!night) nightOverride = false;
    var want = night && App.get('nightStyle', false) && !nightOverride ? G.NIGHT : App.get('style', 0);
    if (clock0.getStyle() !== want) clock0.setStyle(want);
    $('night').style.opacity = night && App.get('nightDim', true) ? 0.55 : 0;
  }
  function clockSettings() {
    var d = settings('Impostazioni orologio'), h = hours();
    d.choice('Sfondo', BG.map(function (b) { return b[0]; }), App.get('background', 0), setBackground)
      .choice('Orologio', G.NAMES, App.get('style', 0), setClock)
      .range('Notte: dalle', h, App.get('nightFrom', 23), App.get('nightTo', 7),
        function (i) { App.set('nightFrom', i); applyNight(); }, function (i) { App.set('nightTo', i); applyNight(); })
      .check('Di notte usa l\'orologio "Notte"', App.get('nightStyle', false), function (on) { App.set('nightStyle', on); nightOverride = false; applyNight(); })
      .check('Di notte abbassa la luminosità', App.get('nightDim', true), function (on) { App.set('nightDim', on); applyNight(); })
      .check('Mostra il prossimo impegno', App.get('showEvent', true), function (on) { App.set('showEvent', on); eventChip(); });
    autoChoice(d)
      .note('Scorri su o giù: a sinistra cambia lo sfondo, a destra l\'orologio.')
      .done();
  }

  // ---------------- meteo ----------------

  var wx = null, loading = false, tried = 0;
  function desc(c) {
    if (c === 0) return 'Sereno';
    if (c === 1) return 'Prevalentemente sereno';
    if (c === 2) return 'Parzialmente nuvoloso';
    if (c === 3) return 'Coperto';
    if (c === 45 || c === 48) return 'Nebbia';
    if (c >= 51 && c <= 57) return 'Pioviggine';
    if (c >= 61 && c <= 65) return 'Pioggia';
    if (c === 66 || c === 67) return 'Pioggia gelata';
    if (c >= 71 && c <= 77) return 'Neve';
    if (c >= 80 && c <= 82) return 'Rovesci';
    if (c === 85 || c === 86) return 'Rovesci di neve';
    return c >= 95 ? 'Temporale' : '';
  }
  function uvLabel(u) { return u < 3 ? 'Basso' : u < 6 ? 'Moderato' : u < 8 ? 'Alto' : u < 11 ? 'Molto alto' : 'Estremo'; }

  function parse(j) {
    var off = (j.utc_offset_seconds || 0) * 1000, c = j.current, y = j.daily, h = j.hourly;
    return {
      off: off, temp: c.temperature_2m, feels: c.apparent_temperature, hum: c.relative_humidity_2m, code: c.weather_code,
      wind: c.wind_speed_10m, precip: c.precipitation, day: c.is_day === 1,
      max: y.temperature_2m_max[0], min: y.temperature_2m_min[0], uv: y.uv_index_max[0] || 0, rain: y.precipitation_probability_max[0] || 0,
      sunrise: y.sunrise[0] * 1000, sunset: y.sunset[0] * 1000,
      days: y.time.map(function (t, i) { return { date: t * 1000 + off, code: y.weather_code[i], max: y.temperature_2m_max[i], min: y.temperature_2m_min[i] }; }),
      hours: h.time.map(function (t, i) { return { time: t * 1000, temp: h.temperature_2m[i], code: h.weather_code[i], day: h.is_day[i] === 1 }; })
    };
  }
  // Ore e giorni del luogo scelto: li leggo come UTC dopo aver aggiunto la differenza
  function placeTime(ms) { var d = new Date(ms + wx.off); return G.two(d.getUTCHours()) + ':' + G.two(d.getUTCMinutes()); }

  function loadWeather(force) {
    var p = App.get('place', null), now = Date.now();
    if (!p || loading) return;
    if (!force && (now - tried < 60000 || now - App.get('wxTime', 0) < 20 * 60000)) return;
    loading = true; tried = now;
    var done = false, timer = setTimeout(function () { end(); }, 25000);
    function end() { if (!done) { done = true; loading = false; clearTimeout(timer); } }
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + p.lat.toFixed(4) + '&longitude=' + p.lon.toFixed(4) +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,is_day' +
      '&hourly=temperature_2m,weather_code,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max' +
      '&timezone=auto&forecast_days=7&timeformat=unixtime')
      .then(function (r) { if (!r.ok) throw new Error('meteo ' + r.status); return r.json(); })
      .then(function (j) {
        var q = App.get('place', null);
        end();
        if (!q || q.lat !== p.lat || q.lon !== p.lon) { loadWeather(true); return; }
        wx = parse(j);
        App.set('wx', j); App.set('wxTime', Date.now());
        drawWeather();
      })
      .catch(function () { end(); if (force) App.toast('Meteo non raggiungibile: riprovo tra poco'); });
  }

  function fit(id) {
    var c = $(id), k = G.dpr(), w = Math.round(c.parentNode.clientWidth * k), h = Math.round(c.parentNode.clientHeight * k);
    c.width = w; c.height = h;
    return { c: c.getContext('2d'), w: w, h: h, d: D * k };
  }
  function nextHours(n, step) {
    var out = [], now = Date.now();
    for (var i = 0; wx && i < wx.hours.length && out.length < n; i++) if (wx.hours[i].time > now) { out.push(wx.hours[i]); i += step - 1; }
    return out;
  }
  function deg(t) { return Math.round(t) + '°'; }
  function vline(c, x0, y0, x1, y1, color, w) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }

  function drawWeather() {
    var place = App.get('place', null);
    $('place').textContent = place ? place.name : '';
    if (window.Foto) Foto.badge(wx);
    mainCard(fit('wMain'), place);
    hourCard(fit('wHours'));
    cwCard(fit('cwCard'), place);
    tile('wWind', 'wind', 'Vento', wx && Math.round(wx.wind) + ' km/h');
    tile('wHum', 'drop', 'Umidità', wx && wx.hum + '%');
    tile('wUv', 'uv', 'Indice UV', wx && Math.round(wx.uv) + ' (' + uvLabel(wx.uv) + ')');
    tile('wRain', 'rain', 'Pioggia', wx && wx.rain + '%', wx && (wx.precip > 0 ? wx.precip.toFixed(1).replace('.', ',') + ' mm ora' : 'probabilità oggi'));
    tile('wSun', 'sunrise', 'Alba', wx && 'Alba ' + placeTime(wx.sunrise), wx && 'Tramonto ' + placeTime(wx.sunset));
  }
  function waiting(o, place) {
    G.text(o.c, place ? 'Meteo in arrivo…' : 'Tocca per scegliere la località', o.w / 2, o.h / 2, 16 * o.d, 400, '#C9D6E8', 'center', o.w * 0.9);
  }
  function mainCard(o, place) {
    var c = o.c, w = o.w, h = o.h;
    if (!wx || !place) { waiting(o, place); return; }
    var wide = w > h * 1.15, th = h * (wide ? 0.60 : 0.64), x = w / 2, bs, y;
    if (wide) {
      G.icon(c, w * 0.27, th * 0.52, Math.min(th * 0.8, w * 0.36), wx.code, wx.day);
      x = w * 0.68; bs = Math.min(th * 0.32, w * 0.16); y = th * 0.10 + bs * 0.9;
    } else {
      G.icon(c, x, th * 0.25, Math.min(w * 0.5, th * 0.4), wx.code, wx.day);
      bs = Math.min(th * 0.19, w * 0.28); y = th * 0.50 + bs * 0.72;
    }
    var room = wide ? w * 0.58 : w * 0.92, s = bs * 0.24;
    G.text(c, Math.round(wx.temp) + '°C', x, y, bs, 700, '#F3F4F6', 'center');
    G.text(c, desc(wx.code), x, y += bs * 0.44, s, 700, '#F3F4F6', 'center', room);
    G.text(c, place.name, x, y += bs * 0.33, s, 400, '#C9D6E8', 'center', room);
    G.text(c, 'Max ' + deg(wx.max) + ' / Min ' + deg(wx.min) + '  ·  Percepita ' + deg(wx.feels), x, y += bs * 0.32, s, 400, '#C9D6E8', 'center', room);
    var pad = w * 0.06, y0 = th + h * 0.025, dh = h * 0.925 - y0, today = Math.floor((Date.now() + wx.off) / DAY);
    vline(c, pad, th + h * 0.01, w - pad, th + h * 0.01, 'rgba(255,255,255,.2)', Math.max(1, o.d));
    var next = wx.days.filter(function (d) { return Math.floor(d.date / DAY) > today; }).slice(0, 5), col = (w - pad * 2) / Math.max(1, next.length), ts = Math.min(dh * 0.17, col * 0.24);
    next.forEach(function (d, i) {
      var cx = pad + col * (i + 0.5), mx = deg(d.max), mn = '  ' + deg(d.min);
      G.text(c, G.WEEK[new Date(d.date).getUTCDay()].slice(0, 3), cx, y0 + dh * 0.20, ts, 400, '#C9D6E8', 'center');
      G.icon(c, cx, y0 + dh * 0.52, Math.min(dh * 0.4, col * 0.62), d.code, true);
      G.font(c, ts, 400);
      var a = c.measureText(mx).width, left = cx - (a + c.measureText(mn).width) / 2;
      G.text(c, mx, left, y0 + dh * 0.92, ts, 400, '#FFFFFF');
      G.text(c, mn, left + a, y0 + dh * 0.92, ts, 400, '#8FA4C0');
    });
    G.text(c, 'Aggiornato alle ' + G.hm(new Date(App.get('wxTime', 0))) + '  ·  tocca per cambiare località', w / 2, h - h * 0.025, Math.max(Math.min(h * 0.028, w * 0.03), 8.5 * o.d), 400, '#8FA4C0', 'center', w * 0.94);
  }
  function hourCard(o) {
    var c = o.c, w = o.w, h = o.h, pad = 12 * o.d, ts = Math.min(h * 0.1, 14 * o.d);
    G.text(c, 'Previsioni orarie', pad, pad + ts * 0.8, ts, 700, '#F3F4F6');
    var hs = nextHours(6, 1), n = hs.length;
    if (!n) return;
    var top = pad + ts * 1.6, col = (w - pad * 2) / n, av = h - top - pad * 0.6, lt = top + av * 0.70, lb = top + av * 0.94;
    var temps = hs.map(function (x) { return x.temp; }), lo = Math.min.apply(null, temps), hi = Math.max.apply(null, temps);
    if (hi - lo < 2) { var m = (hi + lo) / 2; hi = m + 1; lo = m - 1; }
    var pts = hs.map(function (x, i) {
      var cx = pad + col * (i + 0.5);
      G.text(c, placeTime(x.time), cx, top + av * 0.09, av * 0.11, 400, '#9AA0AA', 'center', col * 0.9);
      G.icon(c, cx, top + av * 0.30, Math.min(av * 0.28, col * 0.8), x.code, x.day);
      G.text(c, deg(x.temp), cx, top + av * 0.58, av * 0.12, 700, '#F3F4F6', 'center');
      return [cx, lb - (x.temp - lo) / (hi - lo) * (lb - lt)];
    });
    var gr = c.createLinearGradient(pts[0][0], 0, pts[n - 1][0] + 1, 0);
    gr.addColorStop(0, '#FFB547'); gr.addColorStop(1, '#4F9DFF');
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < n; i++) { var mx = (pts[i - 1][0] + pts[i][0]) / 2; c.bezierCurveTo(mx, pts[i - 1][1], mx, pts[i][1], pts[i][0], pts[i][1]); }
    c.strokeStyle = gr; c.lineWidth = 2 * o.d; c.lineCap = c.lineJoin = 'round'; c.stroke();
    c.fillStyle = gr;
    pts.forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3.2 * o.d, 0, 7); c.fill(); });
  }
  function cwCard(o, place) {
    var c = o.c, w = o.w, h = o.h;
    if (!wx || !place) { waiting(o, place); return; }
    var top = h * 0.55, bs = Math.min(top * 0.32, w * 0.17), x = w * 0.52, y = top * 0.18 + bs * 0.75;
    G.icon(c, w * 0.27, top * 0.55, Math.min(top * 0.72, w * 0.36), wx.code, wx.day);
    G.text(c, Math.round(wx.temp) + '°C', x, y, bs, 700, '#F3F4F6', 'left');
    G.text(c, place.name, x, y += bs * 0.42, bs * 0.28, 400, '#F3F4F6', 'left', w * 0.44);
    G.text(c, desc(wx.code), x, y += bs * 0.36, bs * 0.25, 400, '#9AA0AA', 'left', w * 0.44);
    G.text(c, 'Max ' + deg(wx.max) + ' · Min ' + deg(wx.min), x, y += bs * 0.33, bs * 0.25, 400, '#9AA0AA', 'left', w * 0.44);
    var pad = w * 0.07;
    vline(c, pad, top, w - pad, top, '#252932', Math.max(1, o.d));
    var hs = nextHours(4, 2), col = (w - pad * 2) / 4, bh = h - top;
    hs.forEach(function (q, i) {
      var cx = pad + col * (i + 0.5);
      if (i) vline(c, pad + col * i, top + bh * 0.16, pad + col * i, h - bh * 0.14, '#252932', Math.max(1, o.d));
      G.text(c, placeTime(q.time), cx, top + bh * 0.24, bh * 0.14, 400, '#9AA0AA', 'center', col * 0.84);
      G.icon(c, cx, top + bh * 0.50, Math.min(bh * 0.36, col * 0.72), q.code, q.day);
      G.text(c, deg(q.temp), cx, top + bh * 0.85, bh * 0.16, 400, '#F3F4F6', 'center');
    });
  }
  function tile(id, icon, label, value, extra) {
    var o = fit(id), c = o.c, w = o.w, h = o.h, pad = 10 * o.d, is = Math.min(h * 0.55, w * 0.26);
    G.mini(c, icon, pad + is / 2, h / 2, is);
    var x = pad * 1.8 + is, av = w - x - pad * 0.5, t = Math.min(h * 0.2, 13 * o.d);
    value = value || '—';
    if (icon === 'sunrise' && extra) {
      var s = G.text(c, extra, x, h / 2 + t * 1.25, t * 1.2, 700, '#F3F4F6', 'left', av);
      G.text(c, value, x, h / 2 - t * 0.2, s, 700, '#F3F4F6', 'left', av);
    } else if (extra) {
      G.text(c, label + ':', x, h / 2 - t * 0.8, t, 400, '#9AA0AA', 'left', av);
      G.text(c, value, x, h / 2 + t * 0.55, t * 1.2, 700, '#F3F4F6', 'left', av);
      G.text(c, extra, x, h / 2 + t * 1.75, t, 400, '#9AA0AA', 'left', av);
    } else {
      G.text(c, label + ':', x, h / 2 - t * 0.25, t, 400, '#9AA0AA', 'left', av);
      G.text(c, value, x, h / 2 + t * 1.15, t * 1.2, 700, '#F3F4F6', 'left', av);
    }
  }

  function cityPicker() {
    var d = App.dialog('Località del meteo'), i = el('input', 'field'), list = el('div');
    i.type = 'search'; i.placeholder = 'Scrivi il nome del paese o della città'; i.setAttribute('autocorrect', 'off');
    d.body.appendChild(i);
    d.body.appendChild(list);
    function msg(s) { list.textContent = ''; list.appendChild(el('div', 'note', s)); }
    function search() {
      var q = i.value.trim();
      if (q.length < 2) { msg('Scrivi almeno due lettere.'); return; }
      i.blur();
      msg('Ricerca…');
      fetch('https://geocoding-api.open-meteo.com/v1/search?count=8&language=it&format=json&name=' + encodeURIComponent(q))
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var res = j.results || [];
          if (!res.length) { msg('Nessuna località trovata.'); return; }
          list.textContent = '';
          res.forEach(function (r) {
            var more = [r.admin1, r.country].filter(Boolean).join(', ');
            list.appendChild(App.btn('item', r.name + (more ? '  (' + more + ')' : ''), function () {
              App.set('place', { name: r.name, lat: r.latitude, lon: r.longitude });
              wx = null; App.set('wx', null); App.set('wxTime', 0);
              d.close();
              drawWeather();
              loadWeather(true);
            }));
          });
        })
        .catch(function () { msg('Ricerca non riuscita: controlla la connessione a internet.'); });
    }
    i.addEventListener('keydown', function (e) { if (e.keyCode === 13) search(); });
    d.foot('Annulla', d.close).foot('Cerca', search, true);
  }
  function placeName() { var p = App.get('place', null); return p ? p.name : 'Scegli…'; }
  function cwSettings() {
    var d = settings('Impostazioni orologio e meteo');
    autoChoice(d).choice('Orologio', G.NAMES, clock1.getStyle(), function (i) { clock1.setStyle(i); App.set('cardStyle', i); })
      .button('Località del meteo', placeName(), function () { d.close(); cityPicker(); }).done();
  }
  function weatherSettings() {
    var d = settings('Impostazioni meteo');
    autoChoice(d).button('Località', placeName(), function () { d.close(); cityPicker(); })
      .button('Dati meteo', 'Aggiorna ora', function (b) { b.textContent = 'Aggiornamento…'; loadWeather(true); })
      .note('Previsioni di Open-Meteo.com').done();
  }

  // ---------------- calendario ----------------

  var selected, month = null, COLORS = ['#4F9DFF', '#3DD68C', '#FF9F43', '#B57BFF', '#FF6B8A', '#2ED3E6'];
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g2 = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g2 + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1);
  }
  var FIXED = { '1-1': 'Capodanno', '1-6': 'Epifania', '4-25': 'Festa della Liberazione', '5-1': 'Festa dei Lavoratori', '6-2': 'Festa della Repubblica', '8-15': 'Ferragosto', '10-4': 'San Francesco d\'Assisi', '11-1': 'Ognissanti', '12-8': 'Immacolata Concezione', '12-25': 'Natale', '12-26': 'Santo Stefano' };
  function holiday(d) {
    var f = FIXED[(d.getMonth() + 1) + '-' + d.getDate()];
    if (f) return f;
    var e = easter(d.getFullYear());
    if (dayKey(d) === dayKey(e)) return 'Pasqua';
    e.setDate(e.getDate() + 1);
    return dayKey(d) === dayKey(e) ? 'Lunedì dell\'Angelo' : null;
  }
  function events(key) {
    return App.get('events', []).filter(function (e) { return e.day === key; }).sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
  }
  function shiftMonth(n) { month = new Date(month.getFullYear(), month.getMonth() + n, 1); calendar(); }

  function calendar() {
    if (!month) month = new Date(selected.getFullYear(), selected.getMonth(), 1);
    var box = $('month'), head = el('div'), names = el('div', 'week names'), busy = {}, today = dayKey(G.now()), sel = dayKey(selected);
    box.textContent = '';
    head.id = 'monthHead';
    head.appendChild(App.btn('', '‹', function () { shiftMonth(-1); }));
    var t = el('b', '', (G.MONTHS[month.getMonth()] + ' ' + month.getFullYear()).toUpperCase());
    t.addEventListener('click', function () { selected = startOfDay(G.now()); month = null; calendar(); });
    head.appendChild(t);
    head.appendChild(App.btn('', '›', function () { shiftMonth(1); }));
    box.appendChild(head);
    ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].forEach(function (n) { names.appendChild(el('div', '', n)); });
    box.appendChild(names);
    App.get('events', []).forEach(function (e) { busy[e.day] = true; });
    var off = (month.getDay() + 6) % 7;
    for (var r = 0; r < 6; r++) {
      var row = el('div', 'week');
      for (var i = 0; i < 7; i++) row.appendChild(cell(new Date(month.getFullYear(), month.getMonth(), 1 - off + r * 7 + i)));
      box.appendChild(row);
    }
    function cell(d) {
      var k = dayKey(d), out = d.getMonth() !== month.getMonth();
      var b = App.btn('day' + (out ? ' out' : d.getDay() === 0 || holiday(d) ? ' red' : '') + (k === sel ? ' sel' : '') + (k === today ? ' today' : '') + (busy[k] ? ' busy' : ''), null, function () {
        selected = d;
        if (out) month = null;
        calendar();
      });
      b.appendChild(el('span', '', d.getDate()));
      return b;
    }

    $('agendaTitle').textContent = (sel === today ? 'Agenda di oggi — ' : 'Agenda — ') + G.WEEK[selected.getDay()] + ' ' + selected.getDate() + ' ' + G.MONTHS[selected.getMonth()].slice(0, 3).toLowerCase();
    var list = $('agendaList'), hol = holiday(selected), evs = events(sel);
    list.textContent = '';
    function add(cls, color, a, b) {
      var n = el('div', 'event ' + cls), dot = el('i'), q = el('div');
      dot.style.background = color;
      q.appendChild(el('b', '', a)); q.appendChild(document.createTextNode(b));
      n.appendChild(dot); n.appendChild(q); list.appendChild(n);
      return n;
    }
    if (hol) add('hol', '#FF6B6B', 'Festività', hol);
    evs.forEach(function (e) {
      add('', COLORS[e.id % COLORS.length], e.from + ' - ' + e.to, e.title).addEventListener('click', function () {
        App.confirm('Eliminare l\'impegno?', e.from + '  ' + e.title, 'Elimina', function () {
          App.set('events', App.get('events', []).filter(function (x) { return x.id !== e.id; }));
          calendar(); eventChip();
        });
      });
    });
    if (!evs.length) list.appendChild(el('div', 'empty', hol ? 'Nessun altro impegno.' : 'Nessun impegno. Tocca + per aggiungerne uno: resta salvato solo su questo iPad.'));
  }

  function input(type, value) { var i = el('input', type === 'text' ? 'field' : ''); i.type = type; i.value = value; return i; }
  App.input = input;
  function addEvent() {
    var d = App.dialog('Nuovo impegno — ' + G.WEEK[selected.getDay()] + ' ' + selected.getDate() + ' ' + G.MONTHS[selected.getMonth()]);
    var t = input('text', ''), a = input('time', '09:00'), b = input('time', '10:00'), key = dayKey(selected);
    t.placeholder = 'Cosa devi fare?';
    d.body.appendChild(t);
    d.line('Dalle', a); d.line('Alle', b);
    d.foot('Annulla', d.close).foot('Salva', function () {
      var list = App.get('events', []), from = a.value || '09:00', to = b.value || from;
      if (to < from) to = from;
      list = list.concat([{ id: list.reduce(function (m, e) { return Math.max(m, e.id); }, 0) + 1, day: key, from: from, to: to, title: t.value.trim() || 'Impegno' }]);
      App.set('events', list);
      d.close(); calendar(); eventChip();
    }, true);
  }
  function eventChip() {
    var chip = $('eventChip'), now = G.now(), text = null;
    for (var i = 0; i < 8 && !text && App.get('showEvent', true); i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      events(dayKey(d)).forEach(function (e) {
        if (!text && (i || e.to > G.hm(now))) text = (i === 0 ? 'Oggi' : i === 1 ? 'Domani' : G.WEEK[d.getDay()].slice(0, 3)) + ' ' + e.from + ' · ' + e.title;
      });
    }
    chip.hidden = !text;
    if (text) chip.textContent = text;
  }

  // ---------------- avvio ----------------

  var lastMinute = -1, lastDay = '';
  function tick() {
    var now = G.now();
    Sveglie.check(now);
    autoPage();
    if (now.getMinutes() === lastMinute) return;
    lastMinute = now.getMinutes();
    applyNight(); eventChip(); loadWeather(false); Foto.time(now);
    if (page === WEATHER || page === CW) drawWeather(); // le ore passate escono dalle previsioni
    var k = dayKey(now);
    if (lastDay && k !== lastDay && page === CAL) { selected = startOfDay(now); month = null; calendar(); }
    lastDay = k;
  }

  App.start = function () {
    track = $('track');
    for (var i = 0; i < PAGES; i++) $('dots').appendChild(el('span'));
    var teeth = '', n = 'http://www.w3.org/2000/svg', svg = document.createElementNS(n, 'svg'), path = document.createElementNS(n, 'path');
    for (var q = 0; q < 32; q++) {
      var a = (q - 0.5) * Math.PI / 16 + (q % 2 ? 0.03 : -0.03), r = q % 4 < 2 ? 11.5 : 8.6;
      teeth += (q ? 'L' : 'M') + (12 + Math.cos(a) * r).toFixed(2) + ' ' + (12 + Math.sin(a) * r).toFixed(2);
    }
    path.setAttribute('d', teeth + 'ZM12 8.4a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2Z');
    path.setAttribute('fill-rule', 'evenodd');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.appendChild(path);
    $('gear').appendChild(svg);

    clock0 = new G.Clock($('clock0'), false);
    clock1 = new G.Clock($('clock1'), true);
    clock0.setStyle(App.get('style', 0)); clock1.setStyle(App.get('cardStyle', 1));
    selected = startOfDay(G.now());
    if (App.get('wx', null)) { try { wx = parse(App.get('wx')); } catch (e) { wx = null; } }

    App.brightness();
    gestures();
    $('gear').addEventListener('click', function () { [clockSettings, cwSettings, weatherSettings, null, Foto.settings][page](); });
    $('wMain').addEventListener('click', cityPicker);
    $('cwCard').addEventListener('click', function () { if (!App.get('place', null)) cityPicker(); });
    $('eventChip').addEventListener('click', function () { App.setPage(CAL); });
    $('clock0').addEventListener('click', function () { showDots(); App.toast('Su/giù a sinistra: sfondo  ·  a destra: orologio'); });
    $('agendaAdd').addEventListener('click', addEvent);
    Foto.init(); Sveglie.init();
    layout();
    App.setPage(App.get('page', 0), true);
    tick();
    setInterval(tick, 1000);
    // iOS comunica le nuove misure un attimo dopo la rotazione
    var rt;
    window.addEventListener('resize', function () {
      if (/INPUT|SELECT/.test((document.activeElement || {}).tagName)) { if (window.innerWidth === W) return; } // è la tastiera
      clearTimeout(rt); layout(); rt = setTimeout(layout, 350);
    });
    window.addEventListener('orientationchange', function () { setTimeout(layout, 400); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      lastMinute = -1; tick(); layout(); App.setPage(page, true);
    });
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  };
})();
