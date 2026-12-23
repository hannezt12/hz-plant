/* HZ Plant - laman: Log aktivitas (akordion per bulan + cari blok) dan Riwayat tanpa blok */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nk(s) { return String(s).replace(/\s+/g, '').toUpperCase(); }
  function shell(title, kode, path, extra) {
    close(); root = document.createElement('div'); root.className = 'cfm bpf inp lp'; root.setAttribute('data-bk', 'halaman'); document.body.appendChild(root);
    root.innerHTML = '<div><div class="ph phr">' + HP.ttl('b', title, kode, path).replace('<b ', '<h3 ').replace('</b>', '</h3>') + (extra || '') + '<button class="ab ghost" data-x="1" aria-label="Tutup">' + HP.ic('close') + '</button></div><div class="pb"></div></div>';
    root.onclick = function (e) { if (e.target === root) close(); var t = e.target.closest && e.target.closest('button'); if (t && t.getAttribute('data-x')) close(); };
    return root.querySelector('.pb');
  }
  function close() { if (root) root.remove(); root = null; }
  function two(n) { return ('0' + n).slice(-2); }

  // ---------- log ----------
  function openLog() {
    var pb = shell('Log aktivitas', 'LOG', 'Menu › Log aktivitas', '<button class="ab ghost" data-s="1" aria-label="Cari blok">' + HP.ic('search') + '</button>');
    var q = '', open = {};
    var bar = document.createElement('div'); bar.className = 'srb'; bar.hidden = true; bar.innerHTML = '<input id="lgQ" placeholder="Cari nomor blok" autocomplete="off" autocapitalize="characters">'; root.firstChild.insertBefore(bar, root.querySelector('.pb'));
    root.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('button'); if (t && t.getAttribute('data-s')) { bar.hidden = !bar.hidden; if (!bar.hidden) setTimeout(function () { document.getElementById('lgQ').focus(); }, 50); else { q = ''; document.getElementById('lgQ').value = ''; draw(); } } });
    bar.firstChild.oninput = function () { q = nk(this.value); draw(); };
    function draw() {
      var by = {}, ks, h = '';
      D.log.slice().reverse().forEach(function (e) {
        if (q && !(e.b || []).some(function (n) { return nk(n).indexOf(q) >= 0; })) return;
        var d = new Date(e.t), k = d.getFullYear() + '-' + two(d.getMonth() + 1); (by[k] = by[k] || []).push(e);
      });
      ks = Object.keys(by).sort().reverse();
      if (!ks.length) h = '<div class="muted" style="padding:0.625rem">' + (q ? 'Tidak ada log untuk blok itu.' : 'Belum ada log.') + '</div>';
      ks.forEach(function (k, i) {
        var o = q ? true : (k in open ? open[k] : i === 0);
        h += '<button class="m lgm" data-k="' + k + '"><span>' + esc(D.ymName(k)) + ' <small>(' + by[k].length + ')</small></span><span>' + HP.ic(o ? 'expand' : 'chev') + '</span></button>';
        if (o) h += '<div class="lg">' + by[k].map(function (e) { var d = new Date(e.t); return '<div class="le"><b>' + two(d.getDate()) + '/' + two(d.getMonth() + 1) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + '</b> <i>' + esc(e.a) + '</i><div>' + esc(e.d) + '</div></div>'; }).join('') + '</div>';
      });
      var pb2 = root.querySelector('.pb'); pb2.innerHTML = h;
      pb2.onclick = function (e) { var t = e.target.closest && e.target.closest('[data-k]'); if (!t) return; var k = t.getAttribute('data-k'); open[k] = !(k in open ? open[k] : k === ks[0]); draw(); };
    }
    draw();
  }

  // ---------- riwayat tanpa blok: lihat, buka catatan, pindahkan ke blok yang ada ----------
  function pickBlock(title, done) {   // pilih blok tujuan: ketik nomor, daftar muncul, ketuk
    var o = document.createElement('div'); o.className = 'cfm bpf lp'; o.setAttribute('data-bk', 'lo'); o.style.zIndex = 1500; document.body.appendChild(o);
    o.innerHTML = '<div><div class="ph phr"><h3>' + esc(title) + '</h3><button class="ab ghost" data-x="1" aria-label="Tutup">' + HP.ic('close') + '</button></div><div class="pb"><input type="search" id="ptQ" placeholder="Ketik nomor blok tujuan" autocomplete="off" autocapitalize="characters"><div id="ptL"></div></div></div>';
    function list() {
      var q = nk(o.querySelector('#ptQ').value), all = HP.blocks(), L = o.querySelector('#ptL'); if (!q) { L.innerHTML = '<div class="muted">Ketik nomor blok untuk mencari.</div>'; return; }
      var r = all.filter(function (b) { return nk(b.name).indexOf(q) >= 0; }).slice(0, 30);
      L.innerHTML = r.length ? r.map(function (b) { return '<button class="hi lo nb" data-t="' + all.indexOf(b) + '">' + esc(HP.D.nb(b.name)) + ' \u00B7 ' + HP.fmtHa(b) + ' ha \u00B7 ' + D.worksOf(b.name).length + ' catatan</button>'; }).join('') : '<div class="muted">Tidak ada blok yang cocok.</div>';
    }
    list(); o.querySelector('#ptQ').oninput = list; setTimeout(function () { o.querySelector('#ptQ').focus(); }, 80);
    o.onclick = function (e) {
      var b = e.target.closest && e.target.closest('button'); if (e.target === o || (b && b.getAttribute('data-x'))) { o.remove(); return; }
      if (b && b.getAttribute('data-t') != null) { var blk = HP.blocks()[+b.getAttribute('data-t')]; o.remove(); if (blk) done(blk); }
    };
  }
  function moveOne(w, from, to) {   // satu catatan pekerjaan: blok lama diganti blok tujuan (bila sudah ada di catatan yang sama, entri lama dibuang)
    var dup = w.blok.some(function (x) { return x.name === to; });
    w.blok = w.blok.filter(function (x) { return !(dup && x.name === from); }); w.blok.forEach(function (x) { if (x.name === from) x.name = to; });
    D.logAdd('Pindah riwayat', 'Catatan ' + D.wsum(w) + ': blok ' + from + ' dipindah ke ' + to, [from, to]);
    return D.saveWorks();
  }
  function openLost() {
    var r = D.orphans(HP.blocks().map(function (b) { return b.name; }));
    var pb = shell('Riwayat tanpa blok', 'HIL', 'Menu \u203A Riwayat tanpa blok');
    var h = '<div class="muted">Catatan yang bloknya sudah tidak ada di data. Ketuk catatan untuk membukanya. Pindahkan ke blok yang benar dengan tombol Pindah; catatan ikut ke blok itu. Riwayat tidak pernah dihapus otomatis.</div>', last = '', byN = {};
    if (!r.length) h += '<div class="muted" style="padding:0.625rem">Tidak ada.</div>';
    r.forEach(function (x) { (byN[x.b.name] = byN[x.b.name] || []).push(x); });
    Object.keys(byN).forEach(function (n) {
      h += '<div class="gh">' + esc(HP.D.nb(n)) + ' <small>(' + byN[n].length + ' catatan)</small></div><button class="btn sec lmv" data-ma="' + esc(n) + '">Pindah semua riwayat ' + esc(n) + ' ke blok lain</button>';
      byN[n].forEach(function (x, i) {
        h += '<div class="hi lo"><button class="nb" data-we="' + x.w.id + '" data-bn="' + esc(n) + '">' + D.dmy(x.w.tgl) + ' \u00B7 ' + esc(D.katName(x.w.kat)) + ' \u00B7 ' + D.caraName(x.w.cara) + ' \u00B7 ' + (x.w.jenis === 'rcn' ? 'Rencana' : 'Dikerjakan') + ' \u00B7 ' + D.fmt(x.b.ha) + ' ha</button><button class="btn sec" data-m1="' + x.w.id + '|' + esc(n) + '">Pindah</button></div>';
      });
    });
    pb.innerHTML = h;
    pb.onclick = function (e) {
      var t = e.target.closest && e.target.closest('button'); if (!t) return;
      var ma = t.getAttribute('data-ma'), m1 = t.getAttribute('data-m1'), we = t.getAttribute('data-we');
      if (we) { HP.input.edit(we, t.getAttribute('data-bn')); return; }
      if (ma) pickBlock('Pindah riwayat ' + ma + ' ke blok', function (blk) {
        HP.dlg('Pindah riwayat?', 'HIL.MV', 'Menu \u203A Riwayat tanpa blok \u203A Pindah', '<p>Semua riwayat blok <b>' + esc(ma) + '</b> (pekerjaan, survei, status, kolase) pindah ke blok <b>' + esc(blk.name) + '</b>. Bila blok itu sudah punya riwayat, keduanya digabung.</p>', [{ t: 'Pindahkan', v: 'ok', c: 'pri' }, { t: 'Batal', v: 'no' }]).then(function (v) { if (v === 'ok') HP.blok.moveAll(ma, blk.name).then(function () { HP.toast('Riwayat dipindah ke ' + blk.name); openLost(); }); });
      });
      if (m1) { var a = m1.split('|'), w = D.findWork(a[0]); if (w) pickBlock('Pindah catatan ' + a[1] + ' ke blok', function (blk) { moveOne(w, a[1], blk.name).then(function () { HP.warna.build(); HP.refreshLost(); if (HP.redraw) HP.redraw(); HP.toast('Catatan dipindah ke ' + blk.name); openLost(); }); }); }
    };
  }

  // ---------- cek blok: nama ganda, riwayat tanpa blok, ada di PDF tak ada di data, ditolak saat impor, tanpa luas PDF ----------
  function dist(a, b) { var la = (a[0] + b[0]) / 2 * Math.PI / 180; return Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 111000 * Math.cos(la)); }
  function cen(b) { var x = 0, y = 0; b.pts.forEach(function (q) { x += q[0]; y += q[1]; }); return [x / b.pts.length, y / b.pts.length]; }
  function bbox(b) { var s = 90, w = 180, n = -90, e = -180; b.pts.forEach(function (q) { if (q[0] < s) s = q[0]; if (q[0] > n) n = q[0]; if (q[1] < w) w = q[1]; if (q[1] > e) e = q[1]; }); return [s, w, n, e]; }
  function dups() {
    var g = {}, out = [];
    HP.blocks().forEach(function (b) { (g[nk(b.name)] = g[nk(b.name)] || []).push(b); });
    Object.keys(g).forEach(function (k) {
      var a = g[k]; if (a.length < 2) return;
      var c0 = cen(a[0]), far = 0, touch = false, b0 = bbox(a[0]);
      a.forEach(function (b, i) { if (!i) return; far = Math.max(far, dist(c0, cen(b))); var bb = bbox(b); if (!(bb[2] < b0[0] || b0[2] < bb[0] || bb[3] < b0[1] || b0[3] < bb[1])) touch = true; });
      out.push({ name: a[0].name, parts: a, far: Math.round(far), touch: touch, wrong: far > 500 });
    });
    out.sort(function (x, y) { return x.name < y.name ? -1 : 1; });
    return out;
  }
  function pdfLeft() { var have = {}; HP.blocks().forEach(function (b) { have[nk(b.name)] = 1; }); return ((D.cek || {}).pdfOnly || []).filter(function (n) { return !have[nk(n)]; }); }
  function stats() {
    var names = {}; D.orphans(HP.blocks().map(function (b) { return b.name; })).forEach(function (x) { names[x.b.name] = 1; });
    var d = dups(), c = D.cek || {}, tn = D.tenagaConflicts().length;
    return { dups: d, orphans: Object.keys(names).length, rej: (c.rejected || []).length, pdfOnly: pdfLeft().length, noArea: HP.blocks().filter(function (b) { return b.hs !== 'pdf' && b.hs !== 'hzt'; }).length, tn: tn, total: d.length + ((c.bentrok || []).length ? 1 : 0) + pdfLeft().length + tn };
  }
  function openCek(q0) {
    var pb = shell('Cek blok', 'CEK', 'Menu \u203A Cek blok', '<button class="ab ghost" data-rf="1" aria-label="Refresh">' + HP.ic('sync') + '</button>'), st = stats(), c = D.cek || {}, h = '<div class="muted">Nama dan bentuk blok diperbaiki di HZ Trip, lalu impor ulang. Blok yang tidak ikut diperbarui bisa dihapus satu per satu di bawah; riwayatnya tetap tersimpan.</div>';
    h += '<div class="gh">Hapus blok (' + HP.blocks().length + ')</div><input type="search" id="ckQ" class="inp" placeholder="Ketik nomor blok untuk mencari" autocomplete="off"><div id="ckL"></div>';
    var bt = c.bentrok || [];
    if (bt.length) { h += '<div class="gh">Bentrok hasil gabung (' + bt.length + ')</div><div class="muted">Catatan berbeda untuk blok, tahap, jenis, dan tanggal yang sama; keduanya tetap tersimpan. Periksa di riwayat blok, hapus yang salah.</div>'; bt.forEach(function (x) { h += '<div class="hi lo"><span>' + esc(x.blok) + ' \u00B7 ' + esc(D.katName(x.kat)) + ' \u00B7 ' + (x.jenis === 'rcn' ? 'Rencana' : 'Dikerjakan') + ' \u00B7 ' + D.dmy(x.tgl) + ' \u00B7 dari ' + esc(x.dari) + '</span></div>'; }); h += '<button class="btn sec" data-bc="1">Kosongkan daftar bentrok</button>'; }
    var tcf = D.tenagaConflicts();
    if (tcf.length) {
      h += '<div class="gh">Beda jumlah tenaga (' + tcf.length + ')</div><div class="muted">Vendor dan tanggal sama, tetapi angka Tenaga berbeda (misal dari dua ponsel). Pilih angka yang benar; semua catatan hari itu mengikutinya.</div>';
      tcf.forEach(function (x, i) { h += '<div class="ck"><b>' + esc(x.v + (x.s ? ' / ' + x.s : '')) + '</b> <small>' + D.dmy(x.tgl) + '</small>' + x.vals.map(function (v) { return '<button class="btn sec lmv" data-tc="' + i + '|' + v.t + '">Pakai ' + v.t + ' orang (' + v.n + ' catatan)</button>'; }).join('') + '</div>'; });
    }
    h += '<div class="gh">Nama ganda (' + st.dups.length + ')</div>';
    if (!st.dups.length) h += '<div class="muted">Tidak ada.</div>';
    st.dups.forEach(function (x) {
      h += '<div class="ck"><b>' + esc(HP.D.nb(x.name)) + '</b> <small>' + x.parts.length + ' bagian \u00B7 ' + (x.wrong ? '<span class="rd">berjauhan ' + x.far + ' m, kemungkinan salah nama</span>' : x.touch ? 'bersinggungan / bertumpuk' : 'berdekatan ' + x.far + ' m') + '</small>';
      x.parts.forEach(function (b, i) { h += '<button class="hi lo" data-z="' + esc(b.name) + '|' + i + '"><span>Bagian ' + (i + 1) + ' \u00B7 ' + HP.fmtHa(b) + ' ha \u00B7 ' + b.pts.length + ' titik</span><span>' + HP.ic('chev') + '</span></button>'; });
      h += '</div>';
    });
    var orp = D.orphans(HP.blocks().map(function (b) { return b.name; })), last = '';
    h += '<div class="gh">Riwayat tanpa blok (' + st.orphans + ' blok, ' + orp.length + ' catatan)</div>' + (orp.length ? '<button class="btn sec lmv" data-ol="1">Buka dan pindahkan ke blok lain</button>' : '');
    if (!orp.length) h += '<div class="muted">Tidak ada.</div>';
    orp.forEach(function (x) {
      if (x.b.name !== last) { last = x.b.name; h += '<div class="ck"><b>' + esc(HP.D.nb(last)) + '</b></div>'; }
      h += '<div class="hi lo"><span>' + D.dmy(x.w.tgl) + ' \u00B7 ' + esc(D.katName(x.w.kat)) + ' \u00B7 ' + D.caraName(x.w.cara) + ' \u00B7 ' + (x.w.jenis === 'rcn' ? 'Rencana' : 'Dikerjakan') + ' \u00B7 ' + D.fmt(x.b.ha) + ' ha</span></div>';
    });
    h += '<div class="gh">Ada di PDF, tidak ada di data (' + st.pdfOnly + ')</div>' + (st.pdfOnly ? '<div class="ck">' + esc(pdfLeft().join(', ')) + '</div>' : '<div class="muted">Tidak ada, atau belum dicek. Jalankan Menu \u203A Peta PDF \u203A Ambil luas dari PDF.</div>');
    h += '<div class="gh">Ditolak saat impor terakhir (' + st.rej + ')</div>' + (st.rej ? c.rejected.map(function (r) { return '<div class="hi lo"><span>' + esc(HP.D.nb(r.name)) + ' \u00B7 ' + esc(r.why) + '</span></div>'; }).join('') : '<div class="muted">Tidak ada.</div>');
    var na = HP.blocks().filter(function (b) { return b.hs !== 'pdf' && b.hs !== 'hzt'; });
    h += '<div class="gh">Tanpa luas dari PDF (' + na.length + ')</div>' + (na.length ? '<div class="muted">Ketuk nomor untuk membuka blok di peta.</div><div class="chps">' + na.map(function (b) { return '<button class="chp" data-nb="' + HP.blocks().indexOf(b) + '">' + esc(HP.D.nb(b.name)) + '</button>'; }).join('') + '</div>' : '<div class="muted">Semua blok memakai luas PDF.</div>');
    pb.innerHTML = h;
    function delList() {
      var q = (pb.querySelector('#ckQ').value || '').replace(/\s+/g, '').toUpperCase(), all = HP.blocks(), r = all.filter(function (b) { return !q || String(b.name).replace(/\s+/g, '').toUpperCase().indexOf(q) >= 0; }), L = pb.querySelector('#ckL');
      if (!q) { L.innerHTML = ''; return; }
      var m = r.slice(0, 30).map(function (b) { var i = all.indexOf(b); return '<div class="hi lo"><button class="nb" data-nb="' + i + '">' + esc(HP.D.nb(b.name)) + ' \u00B7 ' + HP.fmtHa(b) + ' ha \u00B7 ' + D.worksOf(b.name).length + ' catatan</button><button class="btn dng" data-d="' + i + '">Hapus</button></div>'; }).join('');
      L.innerHTML = m || '<div class="muted">Tidak ada blok yang cocok.</div>';
      if (r.length > 30) L.innerHTML += '<div class="muted">Menampilkan 30 dari ' + r.length + '. Ketik lebih lengkap untuk mempersempit.</div>';
    }
    delList(); pb.querySelector('#ckQ').oninput = delList;
    root.querySelector('[data-rf]').onclick = function () { openCek(pb.querySelector('#ckQ').value); HP.toast('Daftar diperbarui'); };
    if (q0) { pb.querySelector('#ckQ').value = q0; delList(); }
    pb.onclick = function (e) {
      var tc = e.target.closest && e.target.closest('[data-tc]');
      if (tc) { var ta = tc.getAttribute('data-tc').split('|'), tx = tcf[+ta[0]]; if (tx) { D.syncTenaga(tx.v, tx.s, tx.tgl, +ta[1], true); D.saveWorks().then(function () { HP.toast('Tenaga ' + tx.v + ' ' + D.dmy(tx.tgl) + ' jadi ' + ta[1] + ' orang'); if (HP.refreshLost) HP.refreshLost(); openCek(); }); } return; }
      if (e.target.closest && e.target.closest('[data-ol]')) { openLost(); return; }
      var nb = e.target.closest && e.target.closest('[data-nb]');
      if (nb) { var bn = HP.blocks()[+nb.getAttribute('data-nb')]; if (!bn) return; close(); HP.blokmap.flash(bn); HP.openSheet(bn); return; }
      var dl = e.target.closest && e.target.closest('[data-d]');
      if (dl) {
        var b = HP.blocks()[+dl.getAttribute('data-d')]; if (!b) return;
        if (HP.hanz && HP.hanz.isOpen && HP.hanz.isOpen()) { HP.toast('Keluar dari Peta periksa dahulu'); return; }
        var n = D.worksOf(b.name).length;
        HP.dlg('Hapus blok ' + b.name + '?', 'CEK.DEL', 'Menu \u203A Cek blok \u203A Hapus blok', '<p>Blok <b>' + esc(HP.D.nb(b.name)) + '</b> (' + HP.fmtHa(b) + ' ha) dihapus dari peta. Riwayat (' + n + ' catatan pekerjaan, survei, status, kolase) <b>tetap tersimpan</b> di Riwayat tanpa blok.</p>', [{ t: 'Hapus blok', v: 'ok', c: 'dng' }, { t: 'Batal', v: 'no' }]).then(function (v) { if (v === 'ok') HP.blok.remove(b).then(function () { openCek(); }); });
        return;
      }
      var bc = e.target.closest && e.target.closest('[data-bc]'); if (bc) { D.cek.bentrok = []; D.saveCek(); openCek(); return; }
      var t = e.target.closest && e.target.closest('[data-z]'); if (!t) return;
      var a = t.getAttribute('data-z').split('|'), arr = HP.blocks().filter(function (b) { return b.name === a[0]; }), b = arr[+a[1]]; if (!b) return;
      close(); HP.blokmap.flash(b);
    };
  }
  HP.halaman = { log: openLog, lost: openLost, cek: openCek, count: function () { return stats().total; }, close: close, isOpen: function () { return !!root; } };
})();
