/* HZ Plant - kalender pekerjaan yang sudah dikerjakan: 3 penanda atas (Post 1-3), 2 bawah (Pre, Spot); tap hari = daftar + tambah pekerjaan di hari itu */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root = null, Y, M, S;
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], TOP = ['p1', 'p2', 'p3'], BOT = ['pre', 'spot'];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function ymd(y, m, d) { return y + '-' + p2(m + 1) + '-' + p2(d); }
  function today() { var d = new Date(); return ymd(d.getFullYear(), d.getMonth(), d.getDate()); }
  function done() { return D.works.filter(function (w) { return w.jenis !== 'rcn'; }); }
  function dayName(t) { var a = t.split('-'); var d = new Date(+a[0], +a[1] - 1, +a[2]); return HR[d.getDay()] + ', ' + (+a[2]) + ' ' + BLN[+a[1] - 1] + ' ' + a[0]; }
  function cell(tg, mk, isSel, isToday, out) {
    function sq(k) { return '<i style="background:' + (mk && mk[k] ? D.set.stage[k] : 'transparent') + '"></i>'; }
    return '<button class="kc' + (isSel ? ' sel' : '') + (isToday ? ' td' : '') + (out ? ' out' : '') + '" data-d="' + tg + '"><u style="background:' + (mk && mk.p3 ? D.set.stage.p3 : 'transparent') + '"></u><b>' + (+tg.slice(8)) + '</b><span class="kr">' + ['pre', 'spot', 'p1', 'p2'].map(sq).join('') + '</span></button>';
  }
  function view() {
    var first = new Date(Y, M, 1), lead = (first.getDay() + 6) % 7, n = new Date(Y, M + 1, 0).getDate(), pre = new Date(Y, M, 0).getDate(), map = {}, i, h;
    done().forEach(function (w) { (map[w.tgl] = map[w.tgl] || {})[w.kat] = 1; });
    h = '<div class="ph">' + HP.ttl('b', 'Kalender', 'KAL', 'Kalender').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '<span class="kdn">' + HR[new Date(S.slice(0, 4), +S.slice(5, 7) - 1, +S.slice(8)).getDay()] + '</span></div><div class="pb">';
    h += '<div class="kh"><button class="ab2" data-m="-1" aria-label="Bulan sebelumnya"><span class="rv">' + HP.ic('chev') + '</span></button><b>' + BLN[M] + ' ' + Y + '</b><button class="ab2" data-m="1" aria-label="Bulan berikutnya">' + HP.ic('chev') + '</button></div>';
    h += '<div class="kg kw">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="kg">';
    var t = today(), cells = Math.ceil((lead + n) / 7) * 7;
    for (i = 0; i < cells; i++) {
      var d = i - lead + 1, y = Y, m = M, out = false;
      if (d < 1) { m = M - 1; if (m < 0) { m = 11; y--; } d = pre + d; out = true; } else if (d > n) { m = M + 1; if (m > 11) { m = 0; y++; } d = d - n; out = true; }
      var tg = ymd(y, m, d); h += cell(tg, map[tg], tg === S, tg === t, out);
    }
    h += '</div><div class="kl">' + ['pre', 'spot', 'p1', 'p2', 'p3'].map(function (k) { return '<span><i style="background:' + D.set.stage[k] + '"></i>' + esc(D.katName(k)) + '</span>'; }).join('') + '</div>';
    var ws = done().filter(function (w) { return w.tgl === S; }), ha = 0;
    ws.forEach(function (w) { w.blok.forEach(function (b) { ha += +b.ha || 0; }); });
    h += '<div class="muted kn">' + (ws.length ? ws.length + ' pekerjaan · ' + D.fmt(ha) + ' ha' : 'Belum ada pekerjaan') + '</div>';
    ws.forEach(function (w) {
      h += '<div class="kw2"><div class="kt"><i class="kd" style="background:' + D.set.stage[w.kat] + '"></i><b>' + esc(D.katName(w.kat)) + '</b> · ' + esc(D.caraName(w.cara)) + (w.vendor ? ' · ' + esc(w.vendor) + (w.sub ? ' / ' + esc(w.sub) : '') : '') + '</div><div class="kb">' +
        w.blok.map(function (b) { return '<button class="chip" data-we="' + w.id + '" data-bn="' + esc(b.name) + '"><b>' + esc(b.name) + '</b> ' + D.fmt(b.ha) + ' ha</button>'; }).join('') + '</div></div>';
    });
    h += '</div><div class="pf"><div class="g2"><button class="btn sec" data-close="1">Tutup</button><button class="btn" data-add="1">Input pekerjaan</button></div></div>';
    return h;
  }
  function render() { var o = root.querySelector('.pb'), sc = o ? o.scrollTop : 0; root.innerHTML = '<div>' + view() + '</div>'; root.querySelector('.pb').scrollTop = sc; }
  function close() { if (root) root.remove(); root = null; }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var g = function (n) { return t.getAttribute(n); };
    if (g('data-m')) { M += +g('data-m'); if (M < 0) { M = 11; Y--; } if (M > 11) { M = 0; Y++; } S = ymd(Y, M, 1); render(); return; }
    if (g('data-d')) { S = g('data-d'); var a = S.split('-'); Y = +a[0]; M = +a[1] - 1; render(); return; }
    if (g('data-we')) { HP.input.edit(g('data-we'), g('data-bn')); return; }
    if (g('data-add')) { if (!HP.blocks().length) { HP.toast('Impor blok dulu'); return; } HP.input.open('krj', S); return; }
    if (g('data-close')) close();
  }
  HP.kalender = {
    open: function () { if (root) close(); var d = new Date(); Y = d.getFullYear(); M = d.getMonth(); S = today(); root = document.createElement('div'); root.className = 'cfm bpf inp kal'; document.body.appendChild(root); root.addEventListener('click', onClick); render(); },
    refresh: function () { if (root) render(); }, isOpen: function () { return !!root; }, close: close
  };
})();
