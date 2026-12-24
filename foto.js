/* Pagina foto: copie ridotte salvate sull'iPad (IndexedDB), divise in album. (Safari 12) */
(function () {
  'use strict';
  var $ = App.$, el = App.el;
  var Foto = window.Foto = {};
  var SECONDS = [5, 10, 15, 30, 60, 120], SCALE = [1, 1.5, 2], SIDE = 2048;
  var db = null, dbError = null, meta = [], order = [], index = -1, active = false, paused = false, timer = null, front = null, urls = {}, busy = false, applyRotation = false, wx = null;

  // ---------------- archivio ----------------

  function open(cb) {
    var r;
    try { r = indexedDB.open('foto', 1); } catch (e) { dbError = e; cb(); return; }
    r.onupgradeneeded = function () {
      r.result.createObjectStore('meta', { keyPath: 'id', autoIncrement: true });
      r.result.createObjectStore('data');
    };
    r.onsuccess = function () { db = r.result; cb(); };
    r.onerror = function () { dbError = r.error; cb(); };
  }
  function loadMeta(cb) {
    if (!db) { cb(); return; }
    var out = [], c = db.transaction('meta').objectStore('meta').openCursor();
    c.onsuccess = function () { var k = c.result; if (k) { out.push(k.value); k.continue(); } else { meta = out; cb(); } };
    c.onerror = function () { cb(); };
  }
  function savePhoto(m, buf, cb) {
    var t = db.transaction(['meta', 'data'], 'readwrite'), r = t.objectStore('meta').add(m);
    r.onsuccess = function () { m.id = r.result; t.objectStore('data').put(buf, m.id); };
    t.oncomplete = function () { cb(null); };
    t.onabort = t.onerror = function () { cb(t.error || new Error('salvataggio')); };
  }
  function readData(id, cb) {
    var r = db.transaction('data').objectStore('data').get(id);
    r.onsuccess = function () { cb(r.result || null); };
    r.onerror = function () { cb(null); };
  }
  function removeAlbum(name, cb) {
    var t = db.transaction(['meta', 'data'], 'readwrite');
    meta.forEach(function (m) { if (m.album === name) { t.objectStore('meta').delete(m.id); t.objectStore('data').delete(m.id); } });
    t.oncomplete = function () { loadMeta(cb); };
    t.onabort = function () { App.toast('Non riesco a eliminare l\'album'); cb(); };
  }

  // ---------------- lettura EXIF: rotazione e data dello scatto ----------------

  Foto.exif = function (buf) {
    var v = new DataView(buf), out = { rot: 1, taken: 0 };
    try {
      if (v.getUint16(0) !== 0xFFD8) return out;
      var p = 2;
      while (p + 4 < v.byteLength) {
        var mark = v.getUint16(p), len = v.getUint16(p + 2);
        if (mark === 0xFFE1 && v.getUint32(p + 4) === 0x45786966) { tiff(p + 10); break; }
        if ((mark & 0xFF00) !== 0xFF00 || mark === 0xFFDA) break;
        p += 2 + len;
      }
    } catch (e) { /* dati incompleti: tengo quello che ho letto */ }
    return out;

    function tiff(b) {
      var le = v.getUint16(b) === 0x4949, sub = 0;
      ifd(b + v.getUint32(b + 4, le), function (tag, at) {
        if (tag === 0x0112) out.rot = v.getUint16(at, le) || 1;
        if (tag === 0x8769) sub = v.getUint32(at, le);
      });
      if (sub) ifd(b + sub, function (tag, at) {
        if (tag !== 0x9003) return;
        var o = b + v.getUint32(at, le), s = '';
        for (var i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(o + i));
        var m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(s);
        if (m && +m[1] > 1900) out.taken = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
      });
      function ifd(o, fn) {
        var n = v.getUint16(o, le);
        for (var i = 0; i < n; i++) fn(v.getUint16(o + 2 + i * 12, le), o + 2 + i * 12 + 8);
      }
    }
  };

  /** Safari 12 non raddrizza le foto da solo, i browser nuovi sì: lo scopro con una foto di prova 2x1 "da girare". */
  Foto.detectRotation = function (cb) {
    var c = document.createElement('canvas');
    c.width = 2; c.height = 1; c.getContext('2d').fillRect(0, 0, 2, 1);
    var bin = atob(c.toDataURL('image/jpeg').split(',')[1]), body = [];
    for (var i = 2; i < bin.length; i++) body.push(bin.charCodeAt(i));
    var app1 = [0xFF, 0xD8, 0xFF, 0xE1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4D, 0x4D, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
    var url = URL.createObjectURL(new Blob([new Uint8Array(app1.concat(body))], { type: 'image/jpeg' })), img = new Image();
    img.onload = function () { URL.revokeObjectURL(url); cb(img.naturalWidth === 2); };
    img.onerror = function () { URL.revokeObjectURL(url); cb(false); };
    img.src = url;
  };

  /** Riduce la foto (e la raddrizza se serve) e restituisce un JPEG in un ArrayBuffer. */
  Foto.shrink = function (file, rot, mustRotate, cb) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); cb(new Error('foto non leggibile')); };
    img.onload = function () {
      var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, SIDE / Math.max(w, h)), c = document.createElement('canvas'), x = c.getContext('2d');
      w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
      var o = mustRotate ? rot : 1, turned = o >= 5 && o <= 8;
      c.width = turned ? h : w; c.height = turned ? w : h;
      var m = { 2: [-1, 0, 0, 1, w, 0], 3: [-1, 0, 0, -1, w, h], 4: [1, 0, 0, -1, 0, h], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, h, 0], 7: [0, -1, -1, 0, h, w], 8: [0, -1, 1, 0, 0, w] }[o];
      if (m) x.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
      x.drawImage(img, 0, 0, w, h);
      img.onload = img.onerror = null; // svuotandola scatterebbe un falso errore
      URL.revokeObjectURL(url); img.src = '';
      c.toBlob(function (b) {
        c.width = c.height = 0; // libera subito la memoria: l'iPad Air ne ha poca
        if (!b) { cb(new Error('foto non convertita')); return; }
        readFile(b, cb);
      }, 'image/jpeg', 0.82);
    };
    img.src = url;
  };
  function readFile(blob, cb) {
    var r = new FileReader();
    r.onload = function () { cb(null, r.result); };
    r.onerror = function () { cb(r.error || new Error('lettura')); };
    r.readAsArrayBuffer(blob);
  }

  Foto.add = function (files, album, progress, done) {
    var i = 0, ok = 0, bad = 0, full = false;
    files = Array.prototype.slice.call(files);
    function next() {
      if (i >= files.length || full) { loadMeta(function () { restart(); done(ok, bad, full); }); return; }
      var f = files[i++];
      progress(i, files.length);
      readFile(f.slice(0, 262144), function (e, head) {
        var x = e ? { rot: 1, taken: 0 } : Foto.exif(head);
        Foto.shrink(f, x.rot, applyRotation, function (err, buf) {
          if (err) { bad++; setTimeout(next, 0); return; }
          savePhoto({ album: album, taken: x.taken, added: Date.now() }, buf, function (er) {
            if (er) { if (er.name === 'QuotaExceededError') full = true; bad++; } else ok++;
            setTimeout(next, 0);
          });
        });
      });
    }
    next();
  };

  // ---------------- presentazione ----------------

  function albums() {
    var n = {}, out = [];
    meta.forEach(function (m) { if (!n[m.album]) { n[m.album] = 0; out.push(m.album); } n[m.album]++; });
    return out.sort().map(function (a) { return { name: a, count: n[a], on: App.get('hidden', []).indexOf(a) < 0 }; });
  }
  function restart() {
    var hidden = App.get('hidden', []);
    order = meta.filter(function (m) { return hidden.indexOf(m.album) < 0; });
    if (App.get('shuffle', true)) {
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    } else order.sort(function (a, b) { return (b.taken || b.added) - (a.taken || a.added); });
    index = -1;
    $('photoEmpty').hidden = order.length > 0;
    $('photoEmpty').firstChild.textContent = dbError ? 'Safari non permette di salvare foto qui (navigazione privata?)' : meta.length ? 'Nessun album scelto: aprilo dall\'ingranaggio' : 'Nessuna foto ancora';
    if (!order.length) { hide('layerA'); hide('layerB'); front = null; $('photoDate').textContent = ''; }
    clearTimeout(timer);
    if (active) advance();
  }
  function hide(id) { $(id).classList.remove('show'); }
  function schedule() { clearTimeout(timer); if (active && !paused && order.length) timer = setTimeout(advance, App.get('seconds', 10) * 1000); }

  function advance() {
    if (busy || !order.length || !db) return;
    busy = true;
    index++;
    if (index >= order.length) index = 0;
    var m = order[index], list = order;
    readData(m.id, function (buf) {
      if (!buf || list !== order) { busy = false; if (order.length) timer = setTimeout(advance, buf ? 0 : 1000); return; }
      var id = front === 'layerA' ? 'layerB' : 'layerA', old = front, box = $(id), img = box.querySelector('img');
      var url = URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }));
      img.onload = function () {
        blur(box.querySelector('canvas'), img);
        box.classList.add('show');
        if (old) hide(old);
        front = id; busy = false;
        $('photoDate').textContent = m.taken ? dateText(new Date(m.taken)) : '';
        if (urls[id]) URL.revokeObjectURL(urls[id]);
        urls[id] = url;
        schedule();
      };
      img.onerror = function () { URL.revokeObjectURL(url); busy = false; timer = setTimeout(advance, 1000); };
      img.src = url;
    });
  }
  function dateText(d) { return d.getDate() + ' ' + G.MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  /** Sfondo sfocato: la foto rimpicciolita e poi ringrandita (il filtro blur è troppo pesante per l'iPad Air). */
  function blur(c, img) {
    var s = document.createElement('canvas'), W = window.innerWidth, H = window.innerHeight;
    s.width = 16; s.height = Math.max(1, Math.round(16 * H / W));
    var k = Math.max(s.width / img.naturalWidth, s.height / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
    s.getContext('2d').drawImage(img, (s.width - w) / 2, (s.height - h) / 2, w, h);
    c.width = 256; c.height = Math.round(256 * H / W);
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(s, 0, 0, c.width, c.height);
  }

  Foto.active = function (on) {
    if (on === active) return;
    active = on;
    clearTimeout(timer);
    if (on) { Foto.time(G.now()); if (front) schedule(); else advance(); }
  };
  function setPaused(p) {
    paused = p;
    $('p4').classList.toggle('paused', p);
    clearTimeout(timer);
    if (!p) timer = setTimeout(advance, 1500);
  }
  Foto.time = function (now) { $('pcTime').textContent = G.hm(now); $('pcDate').textContent = G.longDate(now); };
  Foto.badge = function (w) {
    wx = w;
    var b = $('photoBadge'), c = b.querySelector('canvas'), k = G.dpr();
    b.style.display = w && App.get('photoClock', true) ? '' : 'none';
    if (!w) return;
    b.querySelector('span').textContent = Math.round(w.temp) + '°';
    c.width = c.height = Math.round((b.clientHeight || 50) * k);
    G.icon(c.getContext('2d'), c.width / 2, c.height / 2, c.width * 0.8, w.code, w.day);
  };
  function overlay() {
    var on = App.get('photoClock', true), k = SCALE[App.get('clockSize', 0)], root = document.documentElement.style;
    $('photoClock').style.display = on ? '' : 'none';
    $('photoDate').style.display = App.get('photoDate', true) ? '' : 'none';
    root.setProperty('--pc', k); root.setProperty('--pd', k > 1 ? k * 0.9 : 1);
    Foto.badge(wx);
  }
  Foto.layout = function () { overlay(); if (front) blur($(front).querySelector('canvas'), $(front).querySelector('img')); };

  // ---------------- impostazioni ----------------

  function albumLabel() {
    var a = albums(), on = a.filter(function (x) { return x.on; });
    return !a.length ? 'Aggiungi…' : on.length === a.length ? 'Tutti' : on.length === 1 ? on[0].name : on.length + ' album';
  }
  Foto.settings = function () {
    var d = App.settings('Impostazioni foto');
    d.button('Foto e album', albumLabel(), function () { d.close(); manage(); })
      .choice('Cambia foto ogni', SECONDS.map(function (s) { return s < 60 ? s + ' secondi' : s === 60 ? '1 minuto' : s / 60 + ' minuti'; }), Math.max(0, SECONDS.indexOf(App.get('seconds', 10))), function (i) { App.set('seconds', SECONDS[i]); schedule(); })
      .choice('Ordine', ['Casuale', 'Dalla più recente'], App.get('shuffle', true) ? 0 : 1, function (i) { App.set('shuffle', i === 0); restart(); })
      .choice('Dimensione dell\'ora', ['Piccola', 'Media', 'Grande'], App.get('clockSize', 0), function (i) { App.set('clockSize', i); overlay(); })
      .check('Mostra ora e meteo', App.get('photoClock', true), function (on) { App.set('photoClock', on); overlay(); })
      .check('Mostra la data della foto', App.get('photoDate', true), function (on) { App.set('photoDate', on); overlay(); })
      .note('Un tocco: pausa  ·  due tocchi: foto successiva').done();
  };

  function manage() {
    var d = App.dialog('Foto e album'), list = el('div'), name = App.input('text', 'Le mie foto'), pick = el('label', 'blueBtn', 'Scegli le foto dall\'iPad'), file = el('input'), msg = el('div', 'note'), working = false;
    d.body.appendChild(list);
    d.body.appendChild(el('div', 'cap', 'Aggiungi foto all\'album'));
    d.body.appendChild(name);
    pick.style.marginTop = '1rem';
    file.type = 'file'; file.accept = 'image/*'; file.multiple = true;
    pick.appendChild(file);
    d.body.appendChild(pick); d.body.appendChild(msg);
    msg.textContent = 'L\'app tiene una copia ridotta delle foto: gli originali non vengono toccati.';
    file.addEventListener('change', function () {
      if (!file.files.length || working) return;
      if (!db) { msg.textContent = 'Qui Safari non permette di salvare foto.'; return; }
      working = true; pick.style.opacity = 0.4; file.disabled = true;
      Foto.add(file.files, name.value.trim() || 'Le mie foto', function (i, n) { msg.textContent = 'Copio la foto ' + i + ' di ' + n + '… tieni aperta l\'app.'; }, function (ok, bad, full) {
        working = false; pick.style.opacity = 1; file.disabled = false; file.value = '';
        msg.textContent = (ok === 1 ? 'Aggiunta 1 foto.' : 'Aggiunte ' + ok + ' foto.') + (full ? ' Lo spazio per l\'app è finito: elimina un album per aggiungerne altre.' : bad ? ' Non riuscite: ' + bad + '.' : '');
        draw();
      });
    });
    function draw() {
      list.textContent = '';
      albums().forEach(function (a) {
        var s = el('div', 'sw' + (a.on ? ' on' : '')), l = el('div', 'line');
        l.appendChild(el('div', 'lab', a.name + '  ·  ' + a.count + ' foto'));
        var del = App.btn('red', 'Elimina', function () {
          App.confirm('Eliminare l\'album?', 'Tolgo dall\'app le ' + a.count + ' copie di "' + a.name + '". Le foto originali dell\'iPad restano.', 'Elimina', function () { removeAlbum(a.name, function () { draw(); restart(); }); });
        });
        del.style.cssText = 'padding:1rem 1.6rem;font-size:1.3rem';
        l.appendChild(del); l.appendChild(s);
        s.addEventListener('click', function () {
          var h = App.get('hidden', []).filter(function (x) { return x !== a.name; });
          if (a.on) h.push(a.name);
          App.set('hidden', h); draw(); restart();
        });
        list.appendChild(l);
      });
    }
    draw();
    d.foot('Fatto', function () { if (working) App.toast('Aspetta: sto ancora copiando le foto'); else d.close(); }, true);
  }

  Foto.init = function () {
    var tap = null;
    $('photoAdd').addEventListener('click', function (e) { e.stopPropagation(); manage(); });
    $('p4').addEventListener('click', function () {
      if (!order.length) return;
      if (tap) { clearTimeout(tap); tap = null; clearTimeout(timer); advance(); return; }
      tap = setTimeout(function () { tap = null; setPaused(!paused); }, 300);
    });
    overlay();
    Foto.detectRotation(function (must) { applyRotation = must; });
    open(function () { loadMeta(restart); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  };
})();
