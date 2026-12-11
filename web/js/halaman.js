/* HZ Plant - laman: Log aktivitas (akordion per bulan + cari blok) dan Riwayat tanpa blok */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nk(s) { return String(s).replace(/\s+/g, '').toUpperCase(); }
  function shell(title, kode, path, extra) {
    close(); root = document.createElement('div'); root.className = 'cfm bpf inp lp'; document.body.appendChild(root);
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
      if (!ks.length) h = '<div class="muted" style="padding:10px">' + (q ? 'Tidak ada log untuk blok itu.' : 'Belum ada log.') + '</div>';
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

  // ---------- riwayat tanpa blok ----------
  function openLost() {
    var r = D.orphans(HP.blocks().map(function (b) { return b.name; }));
    var pb = shell('Riwayat tanpa blok', 'HIL', 'Peta › Riwayat tanpa blok');
    var h = '<div class="muted">Catatan pekerjaan yang bloknya sudah tidak ada di data blok (misalnya blok dipecah). Hanya untuk dilihat.</div>', last = '';
    if (!r.length) h += '<div class="muted" style="padding:10px">Tidak ada.</div>';
    r.forEach(function (x) {
      if (x.b.name !== last) { last = x.b.name; h += '<div class="gh">' + esc(last) + '</div>'; }
      h += '<div class="hi lo"><span>' + D.dmy(x.w.tgl) + ' · ' + esc(D.katName(x.w.kat)) + ' · ' + D.caraName(x.w.cara) + ' · ' + (x.w.jenis === 'rcn' ? 'Rencana' : 'Dikerjakan') + ' · ' + D.fmt(x.b.ha) + ' ha</span></div>';
    });
    pb.innerHTML = h;
  }
  HP.halaman = { log: openLog, lost: openLost, close: close, isOpen: function () { return !!root; } };
})();
