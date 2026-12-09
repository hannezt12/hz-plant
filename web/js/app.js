/* HZ Plant v0.3.0 - tahap 1: impor blok (.hzblok) + peta GeoPDF (dipasang otomatis dari koordinat tertanam, seperti My Trip), mode Peta dan Satelit */
(function () {
  'use strict';
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var S = { blocks: [], master: null }, busy = false, mode = 'peta', map, polys = [], labels, tile, pdfLayer;

  // ---------- penyimpanan (IndexedDB) ----------
  var HP = window.HP = window.HP || {}, db;
  HP.$ = $; HP.sheetOpen = false;
  HP.blok = { importObj: function (o) { return importObj(o); } };
  HP.busy = function (on, title, msg, pct, onCancel) {
    var b = $('busy'); b.hidden = !on; if (!on) return;
    $('busyT').textContent = title || 'Memproses...'; $('busyM').textContent = msg || ''; $('busyBar').style.width = Math.round((pct || 0) * 100) + '%';
    $('busyX').hidden = !onCancel; $('busyX').onclick = function () { if (onCancel) onCancel(); };
  };
  HP.choosePdf = function () {
    return new Promise(function (res) { var i = $('filePdf'); i.value = ''; i.onchange = function () { res(this.files && this.files[0] || null); }; i.click(); });
  };
  function idb() { return new Promise(function (res, rej) { var r = indexedDB.open('hzplant', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { db = r.result; res(); }; r.onerror = function () { rej(r.error); }; }); }
  function kget(k) { return new Promise(function (res) { var q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(undefined); }; }); }
  function kput(k, v) { return new Promise(function (res, rej) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = function () { rej(t.error); }; }); }
  function kdel(k) { return new Promise(function (res) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = res; }); }
  function saveBlocks() { return kput('blocks', { blocks: S.blocks, master: S.master }); }

  function toast(t) { var e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 3200); }

  // ---------- geometri ----------
  function areaHa(pts) {
    var la = pts[0][0] * Math.PI / 180, kx = 111320 * Math.cos(la), ky = 110540, a = 0, i, p, q;
    for (i = 0; i < pts.length; i++) { p = pts[i]; q = pts[(i + 1) % pts.length]; a += (p[1] * kx) * (q[0] * ky) - (q[1] * kx) * (p[0] * ky); }
    return Math.abs(a) / 2 / 10000;
  }
  function centroid(pts) { var a = 0, b = 0; pts.forEach(function (p) { a += p[0]; b += p[1]; }); return [a / pts.length, b / pts.length]; }
  function bbox(list) { var s = 90, w = 180, n = -90, e = -180; list.forEach(function (p) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; }); return [[s, w], [n, e]]; }
  function nat(a, b) { return String(a.name).localeCompare(String(b.name), 'id', { numeric: true }); }
  function nk(s) { return String(s).replace(/\s+/g, '').toUpperCase(); }

  // ---------- zip (baca) ----------
  function zipRead(u8, re) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.length), i, e = -1;
    for (i = u8.length - 22; i >= Math.max(0, u8.length - 65600); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) return Promise.resolve(null);
    var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), k;
    for (k = 0; k < n && p + 46 <= u8.length; k++) {
      var meth = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      var nm = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
      if (re.test(nm)) {
        var st = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.subarray(st, st + cs);
        if (meth === 0) return Promise.resolve(raw);
        if (meth === 8 && typeof DecompressionStream !== 'undefined') {
          var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(raw); w.close();
          return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
        }
        return Promise.resolve(null);
      }
      p += 46 + nl + xl + cl;
    }
    return Promise.resolve(null);
  }

  // ---------- impor ----------
  function importHzblok(u8) {
    var isZip = u8.length > 3 && u8[0] === 0x50 && u8[1] === 0x4B;
    return (isZip ? zipRead(u8, /\.hzblok$/i) : Promise.resolve(u8)).then(function (b) {
      if (!b) throw new Error('Tidak ada berkas .hzblok di dalamnya');
      var d; try { d = JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw new Error('Bukan berkas data blok'); }
      if (!d || d.hzblok !== 1 || !Array.isArray(d.blocks)) throw new Error('Bukan berkas data blok HZ Trip');
      return importObj(d);
    });
  }
  function importObj(d) {
    return Promise.resolve().then(function () {
      var have = {}, add = 0, upd = 0;
      S.blocks.forEach(function (x) { have[nk(x.name)] = x; });
      d.blocks.forEach(function (x) {
        if (!x || !x.name || !x.pts || x.pts.length < 3) return;
        var o = have[nk(x.name)];
        if (o) { o.pts = x.pts; o.ha = +areaHa(x.pts).toFixed(2); upd++; return; }
        var nb = { name: String(x.name).trim(), pts: x.pts, ha: +areaHa(x.pts).toFixed(2), st: '', bln: '' };
        S.blocks.push(nb); have[nk(nb.name)] = nb; add++;
      });
      if (d.master && d.master.pts && d.master.pts.length >= 3) S.master = { name: d.master.name || 'Master', pts: d.master.pts };
      S.blocks.sort(nat);
      return saveBlocks().then(function () { drawAll(true); toast(add + ' blok baru' + (upd ? ', ' + upd + ' diperbarui' : '')); return true; });
    });
  }
  function importFiles(files) {
    var chain = Promise.resolve();
    Array.prototype.forEach.call(files, function (f) {
      chain = chain.then(function () { return f.arrayBuffer(); }).then(function (ab) {
        var u8 = new Uint8Array(ab), isPdf = u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46;
        if (!isPdf) return importHzblok(u8);
        toast('Memasang peta PDF 0%'); HP.pdfBusy = true;
        return HP.pdf.import(f, function (p) { toast('Memasang peta PDF ' + Math.round(p * 100) + '%'); busy = true; }).then(function () { busy = false; HP.pdfBusy = false; return HP.pdfsrc.save(f); }).then(function () { drawAll(true); toast('Peta PDF terpasang'); }, function (e) { HP.pdfBusy = false; busy = false; throw e; });
      }).catch(function (e) { toast('Gagal: ' + (e && e.message || e)); });
    });
    return chain;
  }

  // ---------- peta ----------
  function styleFor() {
    return mode === 'sat' ? { color: '#FDE047', weight: 1.5, fillColor: '#FDE047', fillOpacity: 0.04 } : (HP.pdf.has() ? { color: '#000000', weight: 0, opacity: 0, fillColor: '#FFFFFF', fillOpacity: 0.001 } : { color: '#374151', weight: 1, fillColor: '#FFFFFF', fillOpacity: 0.001 });
  }
  function drawAll(fit) {
    polys.forEach(function (p) { map.removeLayer(p); }); polys = [];
    if (pdfLayer) { map.removeLayer(pdfLayer); pdfLayer = null; }
    var hasPdf = HP.pdf.has(), has = S.blocks.length > 0;
    $('empty').hidden = has || hasPdf; $('bot').hidden = mode !== 'sat'; document.body.className = mode === 'sat' ? 'sat' : '';
    $('info').textContent = S.blocks.length + ' blok' + (hasPdf ? ' · peta PDF terpasang' : ' · belum ada peta PDF');
    if (mode === 'sat') { if (!tile) tile = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 22, maxNativeZoom: 19 }); tile.addTo(map); }
    else { if (tile) map.removeLayer(tile); }
    $('map').className = mode === 'sat' ? 'sat' : '';
    var bnd = null;
    if (mode === 'peta' && hasPdf) { bnd = HP.pdf.bounds(); pdfLayer = HP.pdf.layer().addTo(map); }
    var st = styleFor();
    S.blocks.forEach(function (b) {
      var p = L.polygon(b.pts, st).addTo(map); p._b = b; p.on('click', function () { openSheet(b); }); polys.push(p);
      if (!b.c) b.c = centroid(b.pts);
    });
    if (fit && (has || bnd)) {
      if (bnd) map.fitBounds(bnd, { animate: false });
      else if (has) map.fitBounds(bbox([].concat.apply([], S.blocks.map(function (b) { return b.pts; }))), { animate: false, padding: [30, 30] });
    }
    drawLabels();
  }
  function drawLabels() {
    labels.clearLayers();
    if (!S.blocks.length || (mode === 'peta' && HP.pdf.has())) return; // PDF sudah memuat garis dan nomor blok sendiri
    var bd = map.getBounds().pad(0.05), n = 0;
    for (var i = 0; i < S.blocks.length && n < 350; i++) {
      var b = S.blocks[i]; if (!b.c || !bd.contains(b.c)) continue;
      L.marker(b.c, { interactive: false, icon: L.divIcon({ className: 'lb', html: '<span>' + esc(b.name) + '</span>', iconSize: [0, 0] }) }).addTo(labels); n++;
    }
  }
  function setMode(m) {
    mode = m; $('mLbl').textContent = m === 'sat' ? 'Satelit' : 'Peta';
    drawAll(false);
  }

  // ---------- lembar blok ----------
  function closeSheet() { $('sheet').hidden = true; }
  function openSheet(b) {
    var sh = $('sheet');
    sh.innerHTML = '<h3>' + esc(b.name) + '</h3><div class="r"><span>Luas</span><span>' + String(b.ha).replace('.', ',') + ' ha</span></div>' +
      '<div class="g2"><label>Status tanaman<select id="shSt"><option value="">-</option>' + ['PC', 'RC1', 'RC2', 'RC3'].map(function (x) { return '<option' + (b.st === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label>Bulan tanam / tebang<input type="month" id="shBl" value="' + esc(b.bln || '') + '"></label></div>' +
      '<div class="g2"><button class="btn sec" id="shX">Tutup</button><button class="btn" id="shY">Simpan</button></div>';
    sh.hidden = false;
    $('shX').onclick = closeSheet;
    $('shY').onclick = function () { b.st = $('shSt').value; b.bln = $('shBl').value; saveBlocks().then(function () { closeSheet(); toast('Tersimpan'); }); };
  }

  // ---------- drawer ----------
  function drawer(on) { $('drawer').hidden = !on; $('scrim').hidden = !on; }
  window.hzBack = function () { if (!$('drawer').hidden) { drawer(false); return true; } if (!$('sheet').hidden) { closeSheet(); return true; } return false; };

  function init() {
    map = L.map('map', { zoomControl: false, attributionControl: false, zoomSnap: 0.25, preferCanvas: true, maxZoom: 22, minZoom: 2 }).setView([-4.8, 105.2], 14);
    labels = L.layerGroup().addTo(map);
    map.on('moveend', drawLabels);
    $('bMenu').onclick = function () { drawer(true); };
    $('scrim').onclick = function () { drawer(false); };
    $('bMode').onclick = function () { setMode(mode === 'sat' ? 'peta' : 'sat'); };
    $('mImp').onclick = function () { drawer(false); $('file').click(); };
    $('file').onchange = function () { var f = this.files; if (f && f.length) importFiles(f).then(function () { $('file').value = ''; }); };
    $('mBlk').onclick = function () { drawer(false); HP.blokpdf.start(); };
    $('mClr').onclick = function () { if (!confirm('Hapus semua blok, peta dan data?')) return; S = { blocks: [], master: null }; Promise.all([kdel('blocks'), HP.pdf.remove(), HP.pdfsrc.clear()]).then(function () { drawer(false); drawAll(false); toast('Data dihapus'); }); };
    var me;
    $('bLoc').onclick = function () {
      map.once('locationfound', function (e) { if (me) map.removeLayer(me); me = L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }).addTo(map); });
      map.once('locationerror', function () { toast('Lokasi tidak tersedia'); });
      map.locate({ setView: true, maxZoom: 18 });
    };
    idb().then(function () { return Promise.all([kget('blocks'), HP.pdf.ready]); }).then(function (r) {
      if (r[0]) { S.blocks = r[0].blocks || []; S.master = r[0].master || null; }
      drawAll(true);
    }).catch(function (e) { toast('Gagal memuat data: ' + (e && e.message || e)); });
  }
  init();
})();
