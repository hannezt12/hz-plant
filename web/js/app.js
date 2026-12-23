/* HZ Plant v0.10.5 - tahap 1: impor blok (.hzblok) + peta GeoPDF (dipasang otomatis dari koordinat tertanam, seperti My Trip), mode Peta dan Satelit */
(function () {
  'use strict';
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var S = { blocks: [], master: null }, busy = false, mode = 'peta', map, tile, pdfLayer;

  // ---------- penyimpanan (IndexedDB) ----------
  var HP = window.HP = window.HP || {}, db;
  HP.$ = $; HP.sheetOpen = false; HP.blocks = function () { return S.blocks; };
  HP.redraw = function () { if (HP.warna) HP.warna.build(); if (HP.filt) HP.filt.clear(); if (map) HP.blokmap.refresh(); };
  HP.blok = { moveAll: function (from, to) { return moveAll(from, to); }, remove: function (b) { return removeBlock(b); }, importObj: function (o, op) { return importObj(o, op); }, save: function () { return saveBlocks(); } };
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
  HP.kv = { get: function (k) { return kget(k); }, put: function (k, v) { if (HP.periksa && HP.periksa.cur && /^(works|surv|log|lists|cek)$/.test(k)) return HP.periksa.persist(k); return kput(k, v); } };
  function saveBlocks() { return kput('blocks', { blocks: S.blocks, master: S.master }); }

  function toast(t, ms, top) { var e = $('toast'); e.textContent = t; e.className = top ? 'top' : ''; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, ms || 3200); }
  HP.toast = toast;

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
  function geoToObj(g) {
    var feats = g.type === 'FeatureCollection' ? g.features : g.type === 'Feature' ? [g] : [], out = [], keys = {}, noName = [];
    var NK = ['name', 'Name', 'NAME', 'nama', 'Nama', 'NAMA', 'blok', 'Blok', 'BLOK', 'no_blok', 'NO_BLOK', 'label', 'Label', 'id', 'ID'];
    (feats || []).forEach(function (f) {
      if (!f || !f.geometry) return;
      var polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [], best = null, ba = -1;
      polys.forEach(function (pg) { var r = pg && pg[0]; if (!r || r.length < 4) return; var pts = r.map(function (c) { return [c[1], c[0]]; }); if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop(); if (pts.length < 3) return; var a = areaHa(pts); if (a > ba) { ba = a; best = pts; } });
      if (!best) return;
      var pr = f.properties || {}; Object.keys(pr).forEach(function (k) { keys[k] = 1; });
      out.push({ pr: pr, pts: best });
    });
    return { out: out, keys: Object.keys(keys), NK: NK };
  }
  var HAK = ['ha', 'Ha', 'HA', 'luas', 'Luas', 'LUAS', 'luas_ha', 'LUAS_HA', 'area_ha', 'AREA_HA', 'area', 'Area'];
  // cocokkan blok berkas dengan blok yang ada berdasarkan POSISI (tumpang tindih >= 70% luas yang lebih kecil, hanya satu lawan satu)
  function bb2(pts) { var s = 90, w = 180, n = -90, e = -180; pts.forEach(function (p) { if (p[0] < s) s = p[0]; if (p[0] > n) n = p[0]; if (p[1] < w) w = p[1]; if (p[1] > e) e = p[1]; }); return [s, w, n, e]; }
  function pip(la, ln, pts) { var c = false, i, j; for (i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > ln) !== (pts[j][1] > ln) && la < (pts[j][0] - pts[i][0]) * (ln - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; }
  function ovl(a, b) {
    var s = Math.min(a.bb[0], b.bb[0]), w = Math.min(a.bb[1], b.bb[1]), n = Math.max(a.bb[2], b.bb[2]), e = Math.max(a.bb[3], b.bb[3]), N = 24, i, j, la, ln, ia, ib, pa = 0, pb = 0, pab = 0, m;
    for (i = 0; i < N; i++) for (j = 0; j < N; j++) { la = s + (n - s) * (i + 0.5) / N; ln = w + (e - w) * (j + 0.5) / N; ia = pip(la, ln, a.pts); ib = pip(la, ln, b.pts); if (ia) pa++; if (ib) pb++; if (ia && ib) pab++; }
    m = Math.min(pa, pb);
    if (m < 3) { var sm = pa <= pb ? a : b, bg = pa <= pb ? b : a, c = centroid(sm.pts); return pip(c[0], c[1], bg.pts) ? 1 : 0; }
    return pab / m;
  }
  function matchPos(oldB, inc) {
    var o = oldB.map(function (b) { return { pts: b.pts, bb: bb2(b.pts), a: areaHa(b.pts) }; }), x = inc.map(function (b) { return { pts: b.pts, bb: bb2(b.pts), a: areaHa(b.pts) }; }), cx = inc.map(function () { return []; }), co = oldB.map(function () { return []; }), r = [];
    x.forEach(function (xi, i) { o.forEach(function (oj, j) { if (xi.bb[2] < oj.bb[0] || oj.bb[2] < xi.bb[0] || xi.bb[3] < oj.bb[1] || oj.bb[3] < xi.bb[1]) return; var mx = Math.max(xi.a, oj.a); if (mx > 0 && Math.min(xi.a, oj.a) / mx < 0.6) return; /* luas beda > 40% = bukan blok yang sama */ if (ovl(xi, oj) >= 0.7) { cx[i].push(j); co[j].push(i); } }); });
    cx.forEach(function (l, i) { if (l.length === 1 && co[l[0]].length === 1) r.push([i, l[0]]); });
    return r;
  }
  function matchName(oldB, inc) { var h = {}, r = []; oldB.forEach(function (b, j) { h[nk(b.name)] = j; }); inc.forEach(function (x, i) { var j = h[nk(x.name)]; if (j != null) r.push([i, j]); }); return r; }
  function renameRecords(rm) {   // riwayat, survei, status, kolase, log ikut ke nama baru (satu putaran: tukar nama pun aman)
    var D = HP.D, f = function (n) { return rm[n] != null ? rm[n] : n; };
    D.works.forEach(function (w) { (w.blok || []).forEach(function (b) { b.name = f(b.name); }); });
    D.surv.forEach(function (s) { s.blok = f(s.blok); }); D.stat.forEach(function (e) { e.blok = f(e.blok); });
    D.kol.forEach(function (p) { p.blok = (p.blok || []).map(f); }); D.log.forEach(function (e) { if (e.b) e.b = e.b.map(f); });
    return Promise.all([D.saveWorks(), D.saveSurv(), D.saveStat(), D.saveKol(), D.saveLog()]);
  }
  function geoImport(g, op) {
    var r = geoToObj(g); if (!r.out.length) throw new Error('GeoJSON tidak berisi poligon blok');
    var nm = null; r.NK.forEach(function (k) { if (!nm && r.keys.indexOf(k) >= 0) nm = k; });
    if (!nm) r.keys.forEach(function (k) { if (!nm && /name|nama|blok|block|label/i.test(k)) nm = k; });
    var go = function (key) {
      var blocks = [], rj = []; r.out.forEach(function (x) { var n = x.pr[key]; if (n == null || String(n).trim() === '') { rj.push({ name: '(tanpa nama)', why: 'properti ' + key + ' kosong' }); return; } var hv = null; HAK.forEach(function (k) { if (hv == null && x.pr[k] != null && x.pr[k] !== '') hv = parseFloat(String(x.pr[k]).replace(',', '.')); }); blocks.push({ name: String(n).trim(), pts: x.pts, ha: hv > 0 ? hv : 0 }); });
      if (!blocks.length) throw new Error('Tidak ada nama blok pada properti "' + key + '"');
      return importObj({ hzblok: 1, app: 'GeoJSON', blocks: blocks, rej: rj }, op);
    };
    if (nm) return go(nm);
    var ks = r.keys.slice(0, 6); if (!ks.length) throw new Error('GeoJSON tanpa properti nama blok');
    return HP.dlg('Pilih properti nama blok', 'IMP.GJ', 'Menu \u203A Import blok (hztrip) \u203A Pilih properti nama blok', '<p>Properti mana yang berisi nomor blok? Contoh isi: ' + esc(ks.map(function (k) { return k + '=' + String(r.out[0].pr[k]); }).join('; ')) + '</p>', ks.map(function (k) { return { t: esc(k), v: k }; }).concat([{ t: 'Batal', v: '' }])).then(function (k) { return k ? go(k) : false; });
  }
  // ---------- berkas data blok .hztrip (terenkripsi) ----------
  var MK = 'fe63dbcc65555f8c992dc2878110277724fc0330536055745712277a1003a97b';
  var MSG_OLD = 'File sudah kedaluwarsa. Pakai file terbaru dari HZ Trip.', MSG_NEW = 'Berkas dari versi HZ Trip yang lebih baru. Perbarui aplikasi.';
  function ex(m) { var e = new Error(m); e.exact = true; return e; }
  function hexU8(h) { var u = new Uint8Array(h.length / 2), i; for (i = 0; i < u.length; i++) u[i] = parseInt(h.substr(i * 2, 2), 16); return u; }
  function hourKey(hn) {
    return crypto.subtle.importKey('raw', hexU8(MK), 'HKDF', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('HZTRIP-BLOK-v1'), info: new TextEncoder().encode('hour:' + hn) }, k, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    });
  }
  function gunzip(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function isHzt(u8) { return u8.length > 2 && u8[0] === 0x48 && u8[1] === 0x5A && u8[2] === 0x54; }
  function unpackHzt(u8) {
    if (u8.length < 34 || !isHzt(u8)) return Promise.reject(ex(MSG_OLD));
    if (u8[3] !== 1) return Promise.reject(ex(MSG_NEW));
    var hdr = u8.slice(0, 5), iv = u8.slice(5, 17), ct = u8.slice(17);
    return hourKey(Math.floor(Date.now() / 3600000))
      .then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv, additionalData: hdr }, k, ct); })
      .then(function (b) { return new Uint8Array(b); }, function () { throw ex(MSG_OLD); })
      .then(function (b) { return hdr[4] === 1 ? gunzip(b).catch(function () { throw ex(MSG_OLD); }) : b; })
      .then(function (b) { try { return JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw ex(MSG_OLD); } });
  }
  HP.hzt = { unpack: unpackHzt, isHzt: isHzt };
  function importHzblok(u8, op) {
    var isZip = u8.length > 3 && u8[0] === 0x50 && u8[1] === 0x4B, get;
    if (isZip) get = zipRead(u8, /\.hzblok$/i).then(function (old) {
      if (old) throw ex(MSG_OLD);
      return zipRead(u8, /\.(hztrip|geojson|json)$/i);
    });
    else get = Promise.resolve(u8);
    return get.then(function (b) {
      if (!b) throw new Error('Tidak ada berkas data blok (.hztrip / .geojson) di dalamnya');
      if (isHzt(b)) return unpackHzt(b).then(function (d) {
        if (!d || d.hzblok !== 1 || !Array.isArray(d.blocks)) throw ex(MSG_OLD);
        return importObj(d, op);
      });
      var d; try { d = JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw new Error('Bukan berkas data blok'); }
      if (d && d.type && /^(FeatureCollection|Feature)$/.test(d.type)) return geoImport(d, op);
      if (d && d.hzblok) throw ex(MSG_OLD);
      throw new Error('Bukan berkas data blok HZ Trip atau GeoJSON');
    });
  }
  // gabung blok ke data, dicocokkan berdasarkan POSISI (bukan nama): cocok satu lawan satu = nama, bentuk, luas diperbarui dan riwayat ikut
  // ke nama baru; pecah/gabung atau tak cocok = blok baru. Blok lama tanpa padanan: ditanyakan (kecuali op.noLost); riwayatnya tetap tersimpan.
  function importObj(d, op) {
    op = op || {};
    return Promise.resolve().then(function () {
      var add = [], upd = [], inc = [], i, rej = (d.rej || []).slice(), nm0 = {};
      d.blocks.forEach(function (x) {
        if (!x || !x.name || !x.pts || x.pts.length < 3) { rej.push({ name: x && x.name ? String(x.name) : '(tanpa nama)', why: !x || !x.name ? 'tanpa nama' : 'titik kurang dari 3' }); return; }
        inc.push(x);
      });
      if (!op.byName) {   // 1 blok = 1 poligon = 1 nama = 1 luas: nama ganda / poligon bertumpuk di dalam berkas ditolak (yang pertama dipakai)
        var seen = {}, okx = [], bbs = [];
        inc.forEach(function (x) {
          var k = nk(x.name); if (seen[k]) { rej.push({ name: String(x.name), why: 'nama ganda di dalam berkas' }); return; }
          var cur = { pts: x.pts, bb: bb2(x.pts) }, dup = null;
          for (var q = 0; q < bbs.length && !dup; q++) { var o2 = bbs[q]; if (cur.bb[2] < o2.bb[0] || o2.bb[2] < cur.bb[0] || cur.bb[3] < o2.bb[1] || o2.bb[3] < cur.bb[1]) continue; if (ovl(cur, o2) >= 0.7) dup = okx[q]; }
          if (dup) { rej.push({ name: String(x.name), why: 'poligon bertumpuk dengan ' + dup.name }); return; }
          seen[k] = 1; okx.push(x); bbs.push(cur);
        });
        inc = okx;
      }
      var sync = !op.noLost && !op.byName;
      if (sync && S.blocks.length >= 4 && inc.length < S.blocks.length * 0.5) {
        return HP.dlg('Import ditolak', 'IMP', 'Menu \u203A Import blok (hztrip)', '<p>Berkas hanya memuat <b>' + inc.length + '</b> blok, sedangkan data punya <b>' + S.blocks.length + '</b>. Import blok menyamakan seluruh data (blok yang tidak ada di berkas dihapus), jadi berkas sebagian ditolak.</p><p>Untuk menambah atau mengganti sebagian blok, pakai <b>Tambah blok (GeoJSON)</b>.</p>', [{ t: 'Mengerti', v: 'no', c: 'pri' }]).then(function () { return false; });
      }
      var pr = op.byName ? matchName(S.blocks, inc) : matchPos(S.blocks, inc), used = {}, byI = {};
      pr.forEach(function (p) { byI[p[0]] = S.blocks[p[1]]; used[p[1]] = 1; });
      inc.forEach(function (x, i) { if (byI[i]) upd.push([byI[i], x]); else add.push(x); });
      var lost = op.noLost ? [] : S.blocks.filter(function (x, j) { return !used[j]; });
      var rm = {}, ren = [], same = 0;
      upd.forEach(function (p) { var nn = String(p[1].name).trim(); if (!op.byName && p[0].name !== nn) { rm[p[0].name] = nn; ren.push(p[0].name + ' → ' + nn); } else same++; });
      var recs = 0; if (lost.length) { var ln = {}; lost.forEach(function (x) { ln[x.name] = 1; }); HP.D.works.forEach(function (w) { w.blok.forEach(function (b) { if (ln[b.name]) recs++; }); }); }
      var kept = {}; S.blocks.forEach(function (x, j) { if (used[j] || op.noLost) kept[nk(rm[x.name] != null ? rm[x.name] : x.name)] = 1; });
      var dupn = add.filter(function (x) { return kept[nk(x.name)]; }).map(function (x) { return x.name; });
      var withHa = inc.filter(function (x) { return x.ha > 0; }).length;
      function names(a, f) { return esc(a.slice(0, 10).map(f).join(', ')) + (a.length > 10 ? ', …' : ''); }
      var h = '<p>Dicocokkan dengan posisi: <b>' + upd.length + '</b> blok (nama sama ' + same + ', ganti nama ' + ren.length + ')' + (ren.length ? '<br>Ganti nama, riwayat ikut: ' + names(ren, function (x) { return x; }) : '') + '</p>';
      h += '<p>Blok baru: <b>' + add.length + '</b>' + (add.length ? ' (' + names(add, function (x) { return x.name; }) + ')' : '') + '<br>Luas dari berkas: <b>' + withHa + '</b> dari ' + inc.length + ' blok' + (withHa < inc.length ? ' (sisanya memakai luas hitungan, ditandai ~)' : '') + '</p>';
      var tum = []; if (!sync) add.forEach(function (x) { var cx2 = { pts: x.pts, bb: bb2(x.pts) }; S.blocks.forEach(function (b, j) { if (used[j]) return; var ob = { pts: b.pts, bb: bb2(b.pts) }; if (cx2.bb[2] < ob.bb[0] || ob.bb[2] < cx2.bb[0] || cx2.bb[3] < ob.bb[1] || ob.bb[3] < cx2.bb[1]) return; if (ovl(cx2, ob) >= 0.5) tum.push(String(x.name).trim() + ' \u2194 ' + b.name); }); });
      if (tum.length) h += '<p class="warn">Bertumpuk dengan blok lama yang tidak diganti: ' + names(tum, function (x) { return x; }) + '. Hapus blok lama di Menu \u203A Cek blok bila salah.</p>';
      if (rej.length) h += '<p class="warn">Ditolak: ' + rej.length + ' (lihat Cek blok).</p>';
      if (dupn.length) h += '<p class="warn">Nama sama dengan blok lama yang tidak cocok posisinya: ' + names(dupn, function (x) { return x; }) + '. Bila blok lama tidak dihapus, nama jadi ganda (lihat Cek blok).</p>';
      if (lost.length) {
        h += '<p>Tidak ada padanan di berkas, <b>dihapus dari peta</b>: <b>' + lost.length + '</b> blok (' + names(lost, function (x) { return x.name; }) + '). Catatan pekerjaannya: ' + recs + ' (tetap tersimpan, tampil di Riwayat tanpa blok).</p>';
      }
      var btns = lost.length ? [{ t: 'Simpan dan hapus ' + lost.length + ' blok lama', v: 'del', c: 'dng' }, { t: 'Batal', v: 'no' }] : [{ t: 'Simpan', v: 'ok', c: 'pri' }, { t: 'Batal', v: 'no' }];
      var ask = (lost.length || ren.length || !op.quiet) ? HP.dlg('Ringkasan import blok', 'IMP', 'Menu › Import blok (hztrip)', h, btns) : Promise.resolve('ok');
      return ask.then(function (v) {
        if (v !== 'ok' && v !== 'del') return false;
        upd.forEach(function (p) { var o = p[0], x = p[1]; o.pts = x.pts; if (!op.byName) o.name = String(x.name).trim(); if (x.ha > 0 && !(op.byName && o.hs === 'hzt')) { o.ha = +(+x.ha).toFixed(2); o.hs = 'hzt'; } else if (o.hs !== 'pdf' && o.hs !== 'hzt') o.ha = +areaHa(x.pts).toFixed(2); });
        add.forEach(function (x) { var pd = x.ha > 0; S.blocks.push({ name: String(x.name).trim(), pts: x.pts, ha: pd ? +(+x.ha).toFixed(2) : +areaHa(x.pts).toFixed(2), hs: pd ? 'hzt' : '', st: '', bln: '' }); });
        if (v === 'del') S.blocks = S.blocks.filter(function (x) { return lost.indexOf(x) < 0; });
        if (d.master && d.master.pts && d.master.pts.length >= 3) S.master = { name: d.master.name || 'Master', pts: d.master.pts };
        S.blocks.sort(nat); var znames = add.map(function (x) { return String(x.name).trim(); }).concat(upd.map(function (u) { return u[0].name; }));
        HP.D.logAdd('Import blok', add.length + ' baru, ' + upd.length + ' dicocokkan' + (ren.length ? ', ganti nama: ' + ren.slice(0, 12).join('; ') : '') + (v === 'del' ? ', ' + lost.length + ' blok lama dihapus (' + recs + ' catatan tetap tersimpan)' : '') + ' · sumber ' + (d.app || 'berkas'), add.map(function (x) { return x.name; }).concat(v === 'del' ? lost.map(function (x) { return x.name; }) : []).slice(0, 80));
        HP.D.cek.rejected = rej; HP.D.cek.tgl = Date.now(); HP.D.saveCek();
        var pre = ren.length ? renameRecords(rm) : Promise.resolve();
        return pre.then(saveBlocks).then(function () { drawAll(!op.zoom); HP.warna.build(); refreshLost(); if (op.zoom && znames.length) { var zb = S.blocks.filter(function (x) { return x.name === znames[0]; })[0]; if (zb) HP.blokmap.flash(zb); } toast(add.length + ' blok baru' + (upd.length ? ', ' + upd.length + ' dicocokkan' : '') + (ren.length ? ', ' + ren.length + ' ganti nama' : '') + (v === 'del' ? ', ' + lost.length + ' dihapus' : '')); return true; });
      });
    });
  }
  // hapus satu blok (poligon, nama, luas); riwayat pekerjaan, survei, status, kolase tetap tersimpan (tampil di Riwayat tanpa blok)
  function removeBlock(b) {
    var i = S.blocks.indexOf(b); if (i < 0) return Promise.resolve(false);
    var n = b.name, w = HP.D.worksOf ? HP.D.worksOf(n).length : 0;
    S.blocks.splice(i, 1);
    HP.D.logAdd('Hapus blok', n + ' dihapus dari peta (' + w + ' catatan tetap tersimpan)', [n]);
    return saveBlocks().then(function () { if (HP.sheetBlock === b) closeSheet(); drawAll(false); HP.warna.build(); refreshLost(); toast('Blok ' + n + ' dihapus, riwayat tetap'); return true; });
  }
  // pindahkan SEMUA riwayat (pekerjaan, survei, status, kolase, log) dari nama blok lama (tanpa blok) ke blok yang ada
  function moveAll(from, to) {
    var rm = {}; rm[from] = to;
    return renameRecords(rm).then(function () { HP.D.logAdd('Pindah riwayat', 'Riwayat blok ' + from + ' dipindah ke blok ' + to, [from, to]); HP.warna.build(); refreshLost(); if (HP.redraw) HP.redraw(); });
  }
  function importFiles(files, op) {
    var chain = Promise.resolve();
    Array.prototype.forEach.call(files, function (f) {
      chain = chain.then(function () { return f.arrayBuffer(); }).then(function (ab) {
        var u8 = new Uint8Array(ab), isPdf = u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46;
        if (!isPdf) return importHzblok(u8, op);
        return HP.impor.pdf(f);
      }).catch(function (e) { toast(e && e.exact ? e.message : 'Gagal: ' + (e && e.message || e)); });
    });
    return chain;
  }

  // ---------- peta ----------
  var limB = null;
  function setLimit() { // batas geser dalam piksel layar: tetap 7% lebar layar di zoom berapa pun
    if (!limB || mode !== 'peta') return;
    var z = map.getZoom(), sz = map.getSize(), m = sz.x * 0.07, top = sz.y * 0.11, bot = sz.y * 0.14, sh = $('sheet'), pb = document.getElementById('pickBar');
    if (sh && !sh.hidden) bot = Math.max(bot, sh.offsetHeight + 16);   // panel blok terbuka: margin bawah = tinggi panel
    if (pb) bot = Math.max(bot, pb.offsetHeight + 16);
    var sw = map.project(limB.getSouthWest(), z), ne = map.project(limB.getNorthEast(), z);
    map.setMaxBounds(L.latLngBounds(map.unproject(L.point(sw.x - m, sw.y + bot), z), map.unproject(L.point(ne.x + m, ne.y - top), z)));
  }
  function drawAll(fit) {
    HP.blokmap.set(S.blocks);
    if (pdfLayer) { map.removeLayer(pdfLayer); pdfLayer = null; }
    var hasPdf = HP.pdf.has(), has = S.blocks.length > 0;
    $('empty').hidden = has || hasPdf; document.body.className = mode === 'sat' ? 'sat' : '';
    $('info').textContent = S.blocks.length + ' blok' + (hasPdf ? ' · peta PDF terpasang' : ' · belum ada peta PDF');
    if (mode === 'sat') { if (!tile) tile = HP.satLayer(); tile.addTo(map); }
    else { if (tile) map.removeLayer(tile); }
    $('map').className = mode === 'sat' ? 'sat' : '';
    var bnd = null;
    if (mode === 'peta' && hasPdf) { bnd = HP.pdf.bounds(); pdfLayer = HP.pdf.layer().addTo(map); }
    // Satelit: hanya nomor blok (garis tidak digambar). Peta + PDF: PDF sudah memuat garis dan nomor. Peta tanpa PDF: garis + nomor.
    HP.blokmap.options({ colors: mode === 'peta', outline: mode === 'peta' && !hasPdf, labels: !(mode === 'peta' && hasPdf), light: mode === 'peta' });
    // Peta: blok terluar ≈88% layar; geser dibatasi kotak blok + jarak layar tetap (7% lebar layar) di zoom berapa pun
    var fitB = null;
    if (bnd) {
      var pts0 = [].concat.apply([], S.blocks.map(function (b) { return b.pts; }));
      fitB = has ? L.latLngBounds(bbox(pts0)).pad(0.07) : bnd; limB = has ? L.latLngBounds(bbox(pts0)) : bnd;
      var zs = map.options.zoomSnap; map.options.zoomSnap = 0; var mz = map.getBoundsZoom(fitB, false); map.options.zoomSnap = zs;
      map.setMinZoom(mz); map.options.maxBoundsViscosity = 1.0; setLimit();
      if (map.getZoom() < mz) map.setZoom(mz, { animate: false });
    } else { limB = null; map.setMinZoom(2); map.setMaxBounds(null); }
    if (fit && (has || bnd)) {
      if (bnd) map.setView(fitB.getCenter(), map.getMinZoom(), { animate: false });
      else if (has) map.fitBounds(bbox([].concat.apply([], S.blocks.map(function (b) { return b.pts; }))), { animate: false, padding: [30, 30] });
    }
  }
  function accInfo() {
    var m = HP.pdf.info(), t;
    if (!m) t = 'Belum ada peta PDF.';
    else {
      var mb = (m.bytes || 0) / 1048576, d = new Date(m.at || 0);
      t = esc(m.name || 'peta.pdf') + '<br>' + (mb ? mb.toFixed(1).replace('.', ',') + ' MB · ' : '') + d.toLocaleDateString('id-ID') + '<br>' + (m.hidden && m.hidden.length ? m.hidden.length + ' lapisan disembunyikan · ' : '') + (m.partial ? 'diproses ' + Math.round((m.pct || 0) * 100) + '%' : 'lengkap');
    }
    $('aInfo').innerHTML = t;
  }
  function setMode(m) {
    mode = m; $('mLbl').textContent = m === 'sat' ? 'Satelit' : 'Peta';
    drawAll(false); if (HP.filt) HP.filt.refreshUi();
  }

  // ---------- lembar blok ----------
  function closeSheet() { if ($('sheet').hidden) return; $('sheet').hidden = true; document.documentElement.classList.remove('shO'); HP.sheetBlock = null; HP.blokmap.select(null); setLimit(); }
  HP.closeSheet = closeSheet;
  function fmtHa(b) { return (b.hs === 'pdf' || b.hs === 'hzt' ? '' : '~') + String(b.ha).replace('.', ','); }
  HP.fmtHa = fmtHa;
  HP.openSheet = function (b) { openSheet(b); };
  function hist(b) {
    var D = HP.D, r = D.worksOf(b.name), h = '';
    h += '<div class="gh">Status tanaman</div><div class="stl"><b>' + esc(D.stText(b.name)) + '</b></div>';
    var ev = D.statOf(b.name).slice().reverse();
    if (ev.length) h += '<div class="hist">' + ev.map(function (e) { return '<div class="hi" data-se="' + e.id + '"><span>' + esc(D.statText(e)) + '</span></div>'; }).join('') + '</div>';
    var A = HP.warna.info(b.name), sv = D.survOf(b.name).slice().reverse();
    if (A && A.S >= 2) {
      var tag = A.pend[A.S] ? 'ulang ' + A.ulangN[A.S] + ' \u00B7 sisa ' + D.fmt(Math.max(0, A.pend[A.S].need - A.pend[A.S].cum)) + ' ha' : A.needSurvey ? 'Perlu survei' : (A.ulangN[A.S] ? 'ulang ' + A.ulangN[A.S] : (A.done && A.days > 15 && !sv.some(function (x) { return x.kat === HP.warna.STG[A.S]; }) ? 'tanpa survei' : ''));
      h += '<div class="gh">Survei' + (tag ? ' \u00B7 ' + esc(tag) : '') + '</div>';
      if (sv.length) h += '<div class="hist">' + sv.map(function (e) { return '<div class="hi" data-sve="' + e.id + '"><span>' + esc(D.survText(e)) + '</span></div>'; }).join('') + '</div>';
    }
    if (r.length) {
      h += '<div class="gh">Riwayat pekerjaan</div><div class="hist">' + r.slice(0, 40).map(function (x) {
        var w = x.w; return '<div class="hi" data-we="' + w.id + '"><span>' + D.dmy(w.tgl) + ' \u00B7 ' + esc(D.katName(w.kat)) + ' \u00B7 ' + D.caraName(w.cara) + ' \u00B7 ' + (w.jenis === 'rcn' ? 'Rencana' : 'Dikerjakan') + ' \u00B7 ' + D.fmt(x.b.ha) + ' ha' + (w.by && HP.id ? '<br><small class="by">' + esc(HP.id.byText(w)) + '</small>' : '') + '</span></div>';
      }).join('') + '</div>';
    }
    var kl = D.kolOf(b.name);
    if (kl.length) h += '<div class="gh">Kolase ke vendor</div><div class="hist">' + kl.map(function (p) { return '<div class="hi" data-ke="' + p.id + '"><span>' + D.dmy(p.tgl) + ' \u00B7 ' + esc(D.katName(p.kat)) + ' \u00B7 ' + esc(p.vendor) + (p.sub ? ' / ' + esc(p.sub) : '') + ' \u00B7 ' + p.blok.length + ' blok</span><i class="kd" style="background:' + D.kolCol(p) + '"></i></div>'; }).join('') + '</div>';
    return h;
  }
  function openSheet(b) {
    var sh = $('sheet'), A = HP.warna.info(b.name), canSv = A && A.S >= 2 && (A.done || A.pend[A.S]);
    sh.innerHTML = '<div class="phr"><h3>' + esc(HP.D.nb(b.name)) + '</h3>' + (canSv ? '<button class="ab ghost" id="shSv" aria-label="Survei">' + HP.ic('check') + '</button>' : '') + '<button class="ab ghost" id="shSd" aria-label="Kirim">' + HP.ic('send') + '</button><button class="ab ghost" id="shEd" aria-label="Input pekerjaan">' + HP.ic('edit') + '</button></div><div class="r"><span>Luas</span><span>' + fmtHa(b) + ' ha</span></div>' + hist(b);
    sh.hidden = false; document.documentElement.classList.add('shO'); HP.blokmap.select(b); sh.scrollTop = 0;
    HP.tag(sh.querySelector('h3'), 'BLK', 'Peta \u203A Blok ' + b.name);
    sh.onclick = function (e) {
      var t = e.target.closest && e.target.closest('button, [data-we], [data-se], [data-sve], [data-ke]'); if (!t) return;
      if (t.id === 'shEd') HP.input.open('krj', null, [b]);
      else if (t.id === 'shSv') HP.survei.open(b.name);
      else if (t.id === 'shSd') HP.kolase.open(b);
      else if (t.getAttribute('data-we')) HP.input.edit(t.getAttribute('data-we'), b.name);
      else if (t.getAttribute('data-se')) HP.status.edit(t.getAttribute('data-se'));
      else if (t.getAttribute('data-sve')) HP.survei.edit(t.getAttribute('data-sve'));
      else if (t.getAttribute('data-ke')) {
        var pk = HP.D.kol.filter(function (x) { return x.id === t.getAttribute('data-ke'); })[0]; if (!pk) return;
        HP.dlg('Paket kolase ' + pk.no, 'KLS.DTL', 'Peta \u203A Blok ' + b.name + ' \u203A Paket kolase', '<div><i class="kd" style="background:' + HP.D.kolCol(pk) + '"></i> ' + esc(HP.D.katName(pk.kat)) + ' \u00B7 ' + esc(pk.vendor) + (pk.sub ? ' / ' + esc(pk.sub) : '') + '<br>' + HP.D.dmy(pk.tgl) + ' \u00B7 ' + pk.blok.length + ' blok<br><b>' + esc(pk.blok.join(', ')) + '</b></div>', [{ t: 'Hapus paket', v: 'del', c: 'dng' }, { t: 'Tutup', v: 'x' }]).then(function (v) {
          if (v !== 'del') return;
          HP.D.logAdd('Hapus paket kolase', pk.vendor + ' \u00B7 ' + HP.D.katName(pk.kat) + ' \u00B7 ' + pk.blok.length + ' blok', pk.blok); HP.D.delKol(pk.id).then(function () { toast('Paket kolase dihapus'); openSheet(b); });
        });
      }
    };
    HP.sheetBlock = b;
    setLimit();   // margin bawah menyesuaikan tinggi panel
    var sz = map.getSize(), c = map.latLngToContainerPoint(L.latLngBounds(b.pts).getCenter()), vt = sz.y * 0.115, vb = sz.y - sh.offsetHeight;
    if (c.y > vb - 24 || c.y < vt) map.panBy([0, c.y - (vt + vb) / 2], { animate: true });   // blok terpilih digeser ke area yang terlihat
  }
  HP.afterWork = function () {
    HP.redraw(); refreshLost();
    var sh = $('sheet'); if (!sh.hidden && HP.sheetBlock) openSheet(HP.sheetBlock);
  };
  function refreshLost() {
    var n = HP.halaman ? HP.halaman.count() : 0;
    if (HP.filt) HP.filt.refreshUi(); $('bLost').hidden = !n; $('bLostN').textContent = n > 99 ? '99+' : n;
  }
  HP.refreshLost = refreshLost;

  // ---------- drawer ----------
  function badges() {
    var n = 0; S.blocks.forEach(function (b) { var st = HP.warna.get(b); if (st && st.need) n++; }); var c = HP.halaman ? HP.halaman.count() : 0;
    function bd(id, v) { var e = $(id); if (!e) return; e.hidden = !v; e.textContent = v > 99 ? '99+' : v; }
    var on = {}; HP.D.orphans(S.blocks.map(function (b) { return b.name; })).forEach(function (x) { on[x.b.name] = 1; });
    bd('bdLost', Object.keys(on).length); bd('bdSrv', n); bd('bdCek', c); bd('bdDat', c); bd('bdPk', HP.hanz ? HP.hanz.pending() : 0);
  }
  function drawer(on) { if (on) { badges(); if (HP.filt) HP.filt.close(); if (!$('sheet').hidden) closeSheet(); } $('drawer').hidden = !on; $('scrim').hidden = !on; }
  var lastBack = 0, addMode = false;
  // laman/panel/dialog paling atas (urutan DOM terakhir) ditutup oleh back; aturan wajib untuk semua laman
  function topClose() {
    var els = document.querySelectorAll('body [data-bk]'); if (!els.length) return false;
    var e = els[els.length - 1], k = e.getAttribute('data-bk'), b;
    if (k === 'lo') { b = e.querySelector('[data-v="no"],[data-v="x"],[data-v=""],[data-n],[data-x]'); if (b) b.click(); return true; }
    if (k === 'id') { b = e.querySelector('[data-c]'); if (b) b.click(); return true; }
    if (k === 'input' || k === 'status' || k === 'survei' || k === 'kolase') { var m = HP[k]; if (m.picking && m.picking()) document.getElementById('pkOk').click(); else m.close(); return true; }
    if (k === 'halaman') { HP.halaman.close(); return true; }
    if (k === 'perf') { HP.perf.back(); return true; }
    if (k === 'kalender') { HP.kalender.close(); return true; }
    if (k === 'cepat') { HP.cepat.close(); return true; }
    if (k === 'cetak') { HP.cetak.close(); return true; }
    if (k === 'hanz') return !!HP.hanz.back();
    if (k === 'mlist') { HP.menu.listBack(); return true; }
    return false;
  }
  window.hzBack = function () {
    if (HP.id && HP.id.blocking()) return true;
    if (HP.input.pkOpen()) { HP.input.pkClose(); return true; }
    if (HP.menu.cmpOpen()) { HP.menu.cmpClose(); return true; }
    if (HP.menu.listOpen()) { HP.menu.listBack(); return true; }
    if (topClose()) return true;
    if (HP.filt && HP.filt.isOpen()) { HP.filt.close(); return true; }
    if (HP.halaman.isOpen()) { HP.halaman.close(); return true; }
    if (HP.kolase.isOpen()) { if (HP.kolase.picking()) document.getElementById('pkOk').click(); else HP.kolase.close(); return true; }
    if (HP.survei.isOpen()) { if (HP.survei.picking()) document.getElementById('pkOk').click(); else HP.survei.close(); return true; }
    if (HP.status.isOpen()) { if (HP.status.picking()) document.getElementById('pkOk').click(); else HP.status.close(); return true; }
    if (HP.input.isOpen()) { if (HP.input.picking()) document.getElementById('pkOk').click(); else HP.input.close(); return true; }
    if (HP.cepat.isOpen()) { HP.cepat.close(); return true; }
    if (HP.cetak.isOpen()) { HP.cetak.close(); return true; }
    if (HP.kalender.isOpen()) { HP.kalender.close(); return true; }
    if (HP.hanz.isOpen() && HP.hanz.back()) return true;
    if (!$('sr').hidden) { $('sr').hidden = true; return true; }
    if (!$('drawer').hidden) { if (HP.menu.tplDirty()) { if (!confirm('Buang perubahan tampilan peta?')) return true; HP.menu.tplRevert(); } drawer(false); return true; }
    if (!$('sheet').hidden) { closeSheet(); return true; }
    var n = Date.now(); if (n - lastBack < 2000) return false; lastBack = n; toast('Tekan sekali lagi untuk keluar', 2000); return true;
  };

  function init() {
    map = L.map('map', { zoomControl: false, attributionControl: false, zoomSnap: 0.5, preferCanvas: true, maxZoom: 21, minZoom: 2 }).setView([-4.8, 105.2], 14);
    map.on('zoomend resize', setLimit);
    HP.map = map; HP.blokmap.attach(map, function (b) { if (HP.pick) { if (b) HP.pick(b); } else if (b) openSheet(b); else if (!$('sheet').hidden) closeSheet(); });
    HP.afterPdf = function (partial) { var first = !pdfLayer; drawAll(first); if (!partial) accInfo(); };
    $('bMenu').onclick = function () { drawer(true); };
    $('scrim').onclick = function () { drawer(false); };
    $('bMode').onclick = function () { setMode(mode === 'sat' ? 'peta' : 'sat'); };
    $('mImp').onclick = function () { drawer(false); $('file').click(); };
    $('mAdd').onclick = function () { drawer(false); addMode = true; $('file').click(); };
    $('file').onchange = function () { var f = this.files, op = addMode ? { noLost: true, zoom: true } : null; addMode = false; if (f && f.length) importFiles(f, op).then(function () { $('file').value = ''; }); };
    $('mSts').onclick = function () { drawer(false); if (!S.blocks.length) { toast('Impor blok dulu'); return; } HP.status.open(); };
    $('mSrv').onclick = function () { drawer(false); if (!S.blocks.length) { toast('Impor blok dulu'); return; } HP.survei.open(); };
    $('mLog').onclick = function () { drawer(false); HP.halaman.log(); };
    $('bLost').onclick = function () { HP.halaman.cek(); };
    $('mCek').onclick = function () { drawer(false); HP.halaman.cek(); };
    $('mLost').onclick = function () { drawer(false); HP.halaman.lost(); };
    $('mPrf').onclick = function () { drawer(false); HP.perf.open(); };
    $('mPk').onclick = function () { drawer(false); HP.hanz.list(); };
    $('mKrm').onclick = function () { drawer(false); HP.hanz.send(); };
    $('mIdn').onclick = function () { drawer(false); HP.id.edit(); };
    $('mKop').onclick = function () { drawer(false); HP.cetak.kop(); };
    $('mCtk').onclick = function () { drawer(false); if (!S.blocks.length) { toast('Impor blok dulu'); return; } HP.cetak.open(); };
    $('mKal').onclick = function () { drawer(false); HP.kalender.open(); };
    (function () { var HRN = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      function lab() { var d = new Date(), p = function (n) { return ('0' + n).slice(-2); }; $('bDate').textContent = HRN[d.getDay()] + ' ' + p(d.getDate()) + '-' + p(d.getMonth() + 1) + '-' + d.getFullYear(); }
      lab(); document.addEventListener('visibilitychange', lab); setInterval(lab, 60000);
      $('bDate').onclick = function () { HP.kalender.open(); }; })();
    function acc(btn, box, arr) { $(btn).onclick = function () { var o = $(box).hidden; $(box).hidden = !o; $(arr).innerHTML = HP.ic(o ? 'expand' : 'chev'); }; }
    acc('mLst', 'lstBox', 'mLstA'); acc('mTpl', 'tplBox', 'mTplA'); acc('gSet', 'boxSet', 'gSetA'); acc('gDat', 'boxDat', 'gDatA');
    $('mFs').onclick = function () { var o = $('fsBox').hidden; $('fsBox').hidden = !o; $('mFsA').innerHTML = HP.ic(o ? 'expand' : 'chev'); if (o) HP.fs.bind($('fsBox')); };
    HP.dur.bind($('durBox')); $('mDur').onclick = function () { var o = $('durBox').hidden; $('durBox').hidden = !o; $('mDurA').innerHTML = HP.ic(o ? 'expand' : 'chev'); if (o) HP.dur.bind($('durBox')); };
    HP.tag($('drawer').querySelector('h1'), 'MNU', 'Menu'); HP.tag($('busyT'), 'PRG', 'Proses'); HP.tag($('bgT'), 'PRG.LAT', 'Proses latar');
    $('mPdf').onclick = function () { var o = $('acc').hidden; $('acc').hidden = !o; $('mPdfA').innerHTML = HP.ic(o ? 'expand' : 'chev'); if (o) accInfo(); };
    $('aPasang').onclick = function () { drawer(false); HP.choosePdf().then(function (f) { if (f) HP.impor.pdf(f); }); };
    $('aLuas').onclick = function () { drawer(false); HP.blokpdf.luas(); };
    $('aBlok').onclick = function () { drawer(false); HP.blokpdf.start(); };
    $('bgX').onclick = function () { HP.impor.cancel(); };
    $('bSearch').onclick = function () { var s = $('sr'); s.hidden = !s.hidden; if (!s.hidden) { $('srI').value = ''; $('srL').innerHTML = ''; setTimeout(function () { $('srI').focus(); }, 50); } };
    $('srI').oninput = function () {
      var q = this.value.replace(/\s+/g, '').toUpperCase(), r = [];
      if (q) S.blocks.forEach(function (b) { var n = nk(b.name), k = n === q ? 0 : (n.indexOf(q) === 0 ? 1 : (n.indexOf(q) > 0 ? 2 : 9)); if (k < 9) r.push({ b: b, k: k }); });
      r.sort(function (x, y) { return x.k - y.k || nat(x.b, y.b); });
      $('srL').innerHTML = r.slice(0, 5).map(function (x, i) { return '<button data-i="' + i + '"><span>' + esc(HP.D.nb(x.b.name)) + '</span><span>' + fmtHa(x.b) + ' ha</span></button>'; }).join('');
      $('srL').onclick = function (e) { var t = e.target.closest ? e.target.closest('button') : null; if (!t) return; var x = r[+t.getAttribute('data-i')]; if (!x) return; $('sr').hidden = true; HP.blokmap.flash(x.b); };
    };
    var me;
    $('bLoc').onclick = function () {
      map.once('locationfound', function (e) { if (me) map.removeLayer(me); me = L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }).addTo(map); });
      map.once('locationerror', function () { toast('Lokasi tidak tersedia'); });
      map.locate({ setView: true, maxZoom: 18 });
    };
    idb().then(function () { return Promise.all([kget('blocks'), HP.pdf.ready, HP.D.load().then(function () { return HP.id.init(); })]); }).then(function (r) {
      HP.menu.build(); HP.warna.build(); HP.filt.init();
      if (r[0]) { S.blocks = r[0].blocks || []; S.master = r[0].master || null; }
      var mig = false; S.blocks.forEach(function (b) { if (b.st && !HP.D.stat.some(function (e) { return e.blok === b.name; })) { HP.D.addStat(b.name, 'awal', b.bln || HP.D.ymNow(), b.st); mig = true; } if (b.st) { b.st = ''; mig = true; } });
      if (mig) { HP.D.saveStat(); saveBlocks(); }
      drawAll(true); HP.warna.build(); refreshLost(); HP.impor.pending(); HP.hanz.init();
    }).catch(function (e) { toast('Gagal memuat data: ' + (e && e.message || e)); });
  }
  init();
})();
