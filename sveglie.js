/* Sveglie: suonano solo con l'app aperta e lo schermo acceso (limite di iOS per le web app). (Safari 12) */
(function () {
  'use strict';
  var $ = App.$, el = App.el, btn = App.btn;
  var Sveglie = window.Sveglie = {};
  var LETTERS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'], SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
  var SOUNDS = ['Alba dolce', 'Campanelle', 'Carillon', 'Sveglia classica', 'Insistente'];
  var audio, unlocked = false, waves = {}, wavs = {}, ringing = null, snooze = null, listScreen = null, previewTimer;

  function all() { return App.get('alarms', []); }
  function save(list) { App.set('alarms', list); chip(); if (listScreen) listScreen.draw(); }

  // ---------------- suoni, calcolati sul momento ----------------

  /** iOS ignora audio.volume: il volume lo metto direttamente nei campioni. */
  Sveglie.volume = function () { return App.get('volume', 100); };
  Sveglie.setVolume = function (v) {
    App.set('volume', v);
    stop();
    Object.keys(wavs).forEach(function (n) { URL.revokeObjectURL(wavs[n]); });
    wavs = {};
    var a = all().filter(function (x) { return x.on; })[0];
    preview(a ? a.sound : 0, 3000);
  };
  Sveglie.quiet = function () { if (!ringing) stop(); };

  function wav(samples, rate) {
    var gain = 32000 * Math.pow(Sveglie.volume() / 100, 1.5);
    var b = new ArrayBuffer(44 + samples.length * 2), v = new DataView(b), i;
    function s(o, t) { for (var k = 0; k < t.length; k++) v.setUint8(o + k, t.charCodeAt(k)); }
    s(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); s(8, 'WAVEfmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    s(36, 'data'); v.setUint32(40, samples.length * 2, true);
    for (i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * gain, true);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }
  function sound(n) {
    var rate = 22050;
    if (!waves[n]) waves[n] = wave(n, rate);
    return wavs[n] || (wavs[n] = wav(waves[n], rate));
  }
  function wave(n, rate) {
    var len = n === 'silenzio' ? 0.2 : n >= 3 ? 2 : 8, out = new Float32Array(Math.floor(rate * len));
    function note(at, freq, dur, vol, bell) {
      var from = Math.floor(at * rate), end = Math.min(out.length, from + Math.floor(dur * rate));
      for (var i = from; i < end; i++) {
        var t = (i - from) / rate, env = Math.min(1, t / 0.008) * (bell ? Math.exp(-t * 3.2 / dur) : 1) * Math.min(1, (dur - t) / 0.02), w = 6.28318 * freq * t;
        out[i] += vol * env * (Math.sin(w) + (bell ? 0.35 * Math.sin(w * 2.76) * Math.exp(-t * 6) + 0.2 * Math.sin(w * 2) : 0.3 * Math.sin(w * 3)));
      }
    }
    var i;
    if (n === 0) [392, 494, 587, 784, 587, 494, 440, 523, 659, 880, 659, 523].forEach(function (f, k) { note(k * 0.62, f, 1.6, 0.28 + k * 0.02, true); });
    if (n === 1) for (i = 0; i < 14; i++) note(i * 0.55, [1047, 1319, 1568, 1319][i % 4], 1.1, 0.42, true);
    if (n === 2) [659, 587, 523, 587, 659, 659, 659, 587, 587, 587, 659, 784, 784, 659, 523, 392].forEach(function (f, k) { note(k * 0.47, f * 2, 0.9, 0.42, true); });
    if (n === 3) for (i = 0; i < 4; i++) { note(i * 0.16, 1976, 0.09, 0.6); note(1 + i * 0.16, 1976, 0.09, 0.6); }
    if (n === 4) for (i = 0; i < 10; i++) note(i * 0.2, i % 2 ? 1760 : 1397, 0.18, 0.7);
    return out;
  }
  function play(n, loop) {
    audio.loop = loop; audio.src = sound(n);
    var p = audio.play();
    return p || Promise.resolve();
  }
  function stop() { audio.pause(); clearTimeout(previewTimer); }
  function preview(n, ms) { stop(); play(n, false).catch(function () {}); previewTimer = setTimeout(stop, ms); }
  /** iOS fa suonare solo dopo un tocco: al primo tocco faccio partire un suono muto. */
  function unlock() {
    if (unlocked) return;
    (ringing ? play(ringing.sound, true) : play('silenzio', false)).then(function () { unlocked = true; chip(); }, function () {});
  }

  // ---------------- quando suona ----------------

  function next(a, now) {
    for (var i = 0; i < 8; i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, a.h, a.m);
      if (d > now && (!a.days || a.days >> (d.getDay() + 6) % 7 & 1)) return d;
    }
    return null;
  }
  function when(d) {
    var now = G.now(), min = Math.max(1, Math.round((d - now) / 60000)), h = Math.floor(min / 60);
    return G.WEEK[d.getDay()] + ' ' + G.hm(d) + ' · tra ' + (h ? h + ' h ' : '') + min % 60 + ' min';
  }
  function daysText(a) {
    return a.days === 0 ? 'Una volta' : a.days === 127 ? 'Tutti i giorni' : a.days === 31 ? 'Lun–Ven' : a.days === 96 ? 'Weekend' : SHORT.filter(function (s, i) { return a.days >> i & 1; }).join(' ');
  }
  Sveglie.check = function (now) {
    if (ringing) return;
    if (snooze && now >= snooze.at) { var s = snooze; snooze = null; ring(s.alarm); return; }
    var stamp = now.toDateString() + ' ' + G.hm(now);
    all().some(function (a) {
      if (!a.on || a.h !== now.getHours() || a.m !== now.getMinutes() || a.last === stamp) return false;
      if (a.days && !(a.days >> (now.getDay() + 6) % 7 & 1)) return false;
      a.last = stamp;
      if (!a.days) a.on = false; // una volta sola
      save(all());
      ring(a);
      return true;
    });
  };
  function ring(a) {
    stop();
    var s = App.screen('ring'), t = el('div', 't'), b = el('div', 'b'), n = el('div', 'n', a.note || G.longDate(G.now()));
    ringing = a;
    s.node.appendChild(el('div', 'k', 'SVEGLIA')); s.node.appendChild(t); s.node.appendChild(n); s.node.appendChild(b);
    function time() { t.textContent = G.hm(G.now()); }
    time();
    var clock = setInterval(time, 1000), limit = setTimeout(end, 600000);
    function end() { clearInterval(clock); clearTimeout(limit); stop(); s.close(); ringing = null; App.brightness(); chip(); }
    b.appendChild(btn('', 'Posticipa 5 min', function () { snooze = { at: new Date(G.now().getTime() + 300000), alarm: a }; end(); App.toast('Suonerà di nuovo tra 5 minuti'); }));
    b.appendChild(btn('', 'Spegni', end));
    $('night').style.opacity = 0;
    App.dim(100); // mentre suona lo schermo è alla massima luminosità
    play(a.sound, true).catch(function () { n.textContent = (a.note ? a.note + ' — ' : '') + 'tocca lo schermo per sentire il suono'; });
  }
  Sveglie.ring = ring;

  function chip() {
    var c = $('alarmChip'), now = G.now(), best = null;
    all().forEach(function (a) { var d = a.on && next(a, now); if (d && (!best || d < best)) best = d; });
    if (snooze && (!best || snooze.at < best)) best = snooze.at;
    c.textContent = '';
    c.appendChild(el('i', '', '⏰'));
    c.appendChild(document.createTextNode(!best ? 'Sveglia' : unlocked ? (best.toDateString() === now.toDateString() ? '' : SHORT[(best.getDay() + 6) % 7] + ' ') + G.hm(best) : G.hm(best) + ' · tocca per attivare il suono'));
    c.classList.toggle('on', !!best);
    return best;
  }

  // ---------------- elenco ----------------

  function openList() {
    var s = App.screen('full', function () { listScreen = null; Sveglie.quiet(); }), top = el('div', 'top'), box = el('div', 'in scroll');
    top.appendChild(btn('', '‹ Orologio', function () { stop(); s.close(); }));
    top.appendChild(el('b', '', 'Sveglie'));
    top.appendChild(btn('blueBtn', '+ Nuova', function () { edit(null); }));
    s.node.appendChild(top); s.node.appendChild(box);
    listScreen = { draw: draw };
    draw();
    function draw() {
      box.textContent = '';
      var best = chip(), vol = el('div', 'line');
      box.appendChild(el('div', 'note', best ? 'Prossima: ' + when(best) : 'Nessuna sveglia attiva'));
      all().slice().sort(function (a, b) { return a.h * 60 + a.m - b.h * 60 - b.m; }).forEach(function (a) {
        var r = el('div', 'alarm' + (a.on ? '' : ' off')), d = el('div', 'd'), sw = el('div', 'sw' + (a.on ? ' on' : ''));
        r.appendChild(el('div', 't', G.two(a.h) + ':' + G.two(a.m)));
        d.appendChild(el('b', '', daysText(a)));
        if (a.note) d.appendChild(el('span', '', a.note));
        d.appendChild(document.createTextNode('♪ ' + SOUNDS[a.sound]));
        r.appendChild(d); r.appendChild(sw);
        r.style.cursor = 'pointer';
        r.addEventListener('click', function () { edit(a); });
        sw.addEventListener('click', function (e) { e.stopPropagation(); a.on = !a.on; a.last = ''; save(all()); });
        box.appendChild(r);
      });
      vol.appendChild(el('div', 'lab', 'Volume sveglie'));
      vol.appendChild(App.slider(Sveglie.volume(), 10, null, Sveglie.setVolume));
      box.appendChild(vol);
      box.appendChild(el('div', 'note', 'Suonano solo se l\'app è aperta e lo schermo è acceso: metti Blocco automatico su "Mai" e tieni l\'iPad in carica. Il 100% corrisponde al volume impostato con i tasti dell\'iPad: tienili alti e regola da qui.'));
    }
  }

  // ---------------- modifica ----------------

  function edit(old) {
    var a = old ? JSON.parse(JSON.stringify(old)) : { id: 0, h: 7, m: 0, days: 0, note: '', sound: 0, on: true };
    var s = App.screen('full', stop), top = el('div', 'top'), box = el('div', 'in scroll split'), wheel = el('div', 'wheel'), opts = el('div', 'opts');
    top.appendChild(btn('', 'Annulla', s.close));
    top.appendChild(el('b', '', old ? 'Modifica sveglia' : 'Nuova sveglia'));
    top.appendChild(btn('blueBtn', 'Salva', function () {
      a.note = note.value.trim(); a.on = true; a.last = '';
      var list = all().filter(function (x) { return x.id !== a.id; });
      if (!a.id) a.id = list.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1;
      save(list.concat([a]));
      s.close();
      App.toast('Suonerà ' + when(next(a, G.now())), 3500);
    }));
    s.node.appendChild(top); s.node.appendChild(box); box.appendChild(wheel); box.appendChild(opts);

    unit('h', 24, 1); wheel.appendChild(el('div', 'sep', ':')); unit('m', 60, 1);
    function unit(k, max, step) {
      var u = el('div', 'u'), n = el('div', '', G.two(a[k]));
      function change(d) { a[k] = (a[k] + d + max) % max; n.textContent = G.two(a[k]); }
      function hold(b, d) { // tenendo premuto va avanti veloce
        var t = null, i = null;
        function off() { clearTimeout(t); clearInterval(i); t = i = null; }
        function on(e) { if (e.cancelable) e.preventDefault(); off(); change(d); t = setTimeout(function () { i = setInterval(function () { change(d); }, 90); }, 450); }
        b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('mousedown', on);
        ['touchend', 'touchcancel', 'mouseup', 'mouseleave'].forEach(function (x) { b.addEventListener(x, off); });
      }
      var up = btn('', '▲', function () {}), down = btn('', '▼', function () {});
      hold(up, step); hold(down, -step);
      u.appendChild(up); u.appendChild(n); u.appendChild(down);
      wheel.appendChild(u);
    }

    opts.appendChild(el('div', 'cap', 'Ripeti (nessun giorno = una volta sola)'));
    var row = el('div', 'days'), quick = el('div', 'quick');
    opts.appendChild(row); opts.appendChild(quick);
    function drawDays() {
      row.textContent = '';
      LETTERS.forEach(function (l, i) { row.appendChild(btn(a.days >> i & 1 ? 'on' : '', l, function () { a.days ^= 1 << i; drawDays(); })); });
    }
    drawDays();
    [['Lun–Ven', 31], ['Weekend', 96], ['Tutti', 127], ['Nessuno', 0]].forEach(function (q) { quick.appendChild(btn('', q[0], function () { a.days = q[1]; drawDays(); })); });
    opts.appendChild(el('div', 'cap', 'Nota'));
    var note = App.input('text', a.note);
    note.placeholder = 'es. "Prendere la medicina"';
    opts.appendChild(note);
    opts.appendChild(el('div', 'cap', 'Suono'));
    var l = el('div', 'line'), sel = el('select');
    SOUNDS.forEach(function (n, i) { var o = el('option', '', n); o.value = i; sel.appendChild(o); });
    sel.value = a.sound;
    sel.style.cssText = 'flex:1;max-width:none;margin-right:1rem';
    sel.addEventListener('change', function () { a.sound = parseInt(sel.value, 10); listen(); });
    function listen() { preview(a.sound, 6000); }
    l.appendChild(sel); l.appendChild(btn('val short', '► Ascolta', listen));
    opts.appendChild(l);
    if (old) {
      var del = btn('item red', 'Elimina sveglia', function () {
        App.confirm('Eliminare la sveglia?', 'Sveglia delle ' + G.two(old.h) + ':' + G.two(old.m), 'Elimina', function () { save(all().filter(function (x) { return x.id !== old.id; })); s.close(); });
      });
      opts.appendChild(del);
    }
  }

  Sveglie.init = function () {
    audio = document.createElement('audio');
    audio.setAttribute('playsinline', '');
    document.addEventListener('touchend', unlock, true);
    document.addEventListener('click', unlock, true);
    $('alarmChip').addEventListener('click', openList);
    chip();
    setInterval(function () { if (!ringing) chip(); }, 30000);
  };
})();
